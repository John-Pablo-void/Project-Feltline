import { assert } from '../engine/model';
import type { RecordV1 } from '../storage/history';
import { readRecord } from '../storage/backup';
import type { Store } from '../storage/play';
import type { Snapshot, RoomHost } from './host';
import { bytesToHex, utf8ToBytes } from '@noble/ciphers/utils';
import { sha256 } from '@noble/hashes/sha256';

type Frame = {
  kind: 'transfer';
  type: 'ask' | 'accept' | 'block' | 'next' | 'saved' | 'activate' | 'done' | 'cancel';
  part?: string;
  last?: boolean;
  digest?: string;
  id: string;
};
type Stage = 'confirm' | 'offered' | 'verify' | 'copying' | 'waiting' | 'retired' | 'received';
export type Transfer = { step: Stage; name: string; check: string };
type API = {
  send: (peer: string, f: Frame) => void;
  show: (view?: Transfer, message?: string) => void;
  finish: (receiver: boolean, issue?: string) => void;
  snapshot: () => Snapshot | undefined;
  store: () => Store;
};
const hash = (text: string) => bytesToHex(sha256(utf8ToBytes(text)));
// One block in flight. Stage separately, then retire the source before activation.
export class Handoff {
  private session?: Transfer & { peer: string; seat: number; id: string; expires: number };
  private buffer = '';
  private staged?: RecordV1;
  private digest = '';
  constructor(private api: API) {}
  get busy() {
    return !!this.session;
  }
  private step(step: Stage) {
    const s = this.session!;
    s.step = step;
    s.expires = Date.now() + 60000;
    this.api.show({ name: s.name, check: s.check, step });
  }
  private send(type: Frame['type'], more: Partial<Frame> = {}) {
    const s = this.session!;
    this.api.send(s.peer, { kind: 'transfer', type, id: s.id, ...more });
  }
  offer(host: RoomHost, seat: number, check: string, id: string) {
    assert(!this.busy, 'Already transferring.');
    const peer = host.successor(seat);
    this.session = {
      seat,
      peer,
      name: this.api.snapshot()!.players[seat].name,
      step: 'offered',
      id,
      check,
      expires: 0,
    };
    this.step('offered');
    this.send('ask');
  }
  accept() {
    if (this.session?.step !== 'verify') return;
    this.step('copying');
    this.send('accept');
  }
  confirm(host: RoomHost) {
    const s = this.session;
    if (!s || s.step !== 'confirm') return;
    try {
      this.buffer = host.transferable(s.seat, s.id);
      assert(this.buffer.length < 8000000, 'Game too large.');
      this.digest = hash(this.buffer);
      this.step('copying');
      this.block();
    } catch {
      this.cancel();
    }
  }
  private block() {
    const part = this.buffer.slice(0, 4000);
    this.buffer = this.buffer.slice(part.length);
    this.send('block', { part, last: !this.buffer, digest: this.digest });
  }
  private reset(reason?: string) {
    if (this.staged)
      try {
        this.api.store().discard?.(this.staged.id);
      } catch {}
    this.staged = undefined;
    this.buffer = '';
    this.session = undefined;
    this.digest = '';
    this.api.show(undefined, reason);
  }
  interrupted(peer?: string) {
    if (!this.session || (peer && peer !== this.session.peer)) return;
    if (this.session.step === 'retired')
      this.api.finish(
        false,
        'Host transfer was interrupted. Check the recipient’s Saved Games before using Recover here.',
      );
    else if (this.session.step === 'received') this.api.finish(true);
    else this.reset('Transfer cancelled. The original host keeps the game.');
  }
  tick() {
    if (this.session && Date.now() > this.session.expires) this.cancel();
  }
  cancel() {
    if (this.session) {
      this.send('cancel');
      this.interrupted();
    }
  }
  receive(peer: string, msg: Frame, check: string, host?: RoomHost) {
    const view = this.api.snapshot(),
      db = this.api.store();
    if (!this.session) {
      if (
        host ||
        msg.type !== 'ask' ||
        !view?.board?.state.result ||
        view.spectator ||
        !/^[a-f0-9]{32}$/.test(msg.id)
      )
        return;
      this.session = {
        peer,
        id: msg.id,
        name: view.players[view.host].name,
        seat: view.me,
        step: 'verify',
        check,
        expires: 0,
      };
      this.step('verify');
      return;
    }
    const s = this.session;
    if (peer !== s.peer || msg.id !== s.id) return;
    if (msg.type === 'cancel') {
      this.interrupted();
      return;
    }
    try {
      if (host) {
        assert(s.step === 'retired' || host.successor(s.seat) === peer, 'Seat changed.');
        if (msg.type === 'accept' && s.step === 'offered') {
          this.step('confirm');
          return;
        }
        if (msg.type === 'next' && s.step === 'copying' && this.buffer) {
          this.block();
          return;
        }
        if (
          msg.type === 'saved' &&
          s.step === 'copying' &&
          !this.buffer &&
          this.digest === msg.digest
        ) {
          host.retire(s.seat);
          this.step('retired');
          this.send('activate');
          return;
        }
        if (msg.type === 'done' && s.step === 'retired') {
          host.acknowledgeTransfer();
          this.api.finish(false);
          return;
        }
      } else {
        if (msg.type === 'block' && s.step === 'copying') {
          assert(
            typeof msg.part === 'string' && msg.part.length <= 4000 && this.buffer.length < 8000000,
            'Invalid block.',
          );
          this.buffer += msg.part;
          if (!msg.last) {
            this.send('next');
            return;
          }
          assert(hash(this.buffer) === msg.digest, 'Incomplete transfer.');
          const record = readRecord(this.buffer);
          assert(
            record.lineage === (view?.board?.lineage ?? view?.board?.id) &&
              record.id === s.id &&
              record.roomHost === s.seat &&
              !record.retired &&
              record.cursor === view?.board?.cursor &&
              db.exists &&
              !db.exists(record.id) &&
              db.stage,
            'Cannot stage a new game.',
          );
          db.stage(s.id, record);
          this.staged = record;
          this.step('waiting');
          this.send('saved', { digest: msg.digest });
          return;
        }
        if (
          msg.type === 'activate' &&
          s.step === 'waiting' &&
          this.staged &&
          db.exists &&
          !db.exists(s.id)
        ) {
          db.save(this.staged);
          this.step('received');
          this.send('done');
          try {
            db.discard?.(s.id);
          } catch {}
          this.api.finish(true);
          return;
        }
      }
      throw Error('Transfer out of order.');
    } catch {
      this.cancel();
    }
  }
}
