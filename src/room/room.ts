import { bytesToHex } from '@noble/ciphers/utils';
import { Handoff, type Transfer } from './handoff';
import { assert, type Action, type Member, validate, validateSides } from '../engine/model';
import { conserve } from '../engine/pots';
import type { Store } from '../storage/play';
import {
  type CardCommand,
  RoomHost,
  member,
  type CreateRoom,
  type Request,
  type Snapshot,
} from './host';
import { type Wire, hello, createCode, parseCode, type Transport, type Packet } from './protocol';

export type Options =
  CreateRoom | { join: string; player: Member; watch?: boolean; token?: string };
type Link = {
  key?: ReturnType<typeof hello>;
  alternate?: Wire;
  wire?: Wire;
  seen: number;
  joined: boolean;
};
type Screen = {
  transfer?: Transfer;
  migrated?: boolean;
  code: string;
  display?: string;
  snapshot?: Snapshot;
  requests: Request[];
  error: string;
  status: string;
  closed: boolean;
  endedByHost?: boolean;
  canRetry?: boolean;
  sending: boolean;
};
export function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

function checkSnapshot(s: Snapshot) {
  assert(
    (s?.spectator ? s.me === -1 : s?.players?.[s.me]) &&
      s.players[s.host] &&
      Array.isArray(s.connected) &&
      s.players.length <= 10,
    'Invalid room.',
  );
  assert(
    Array.isArray(s.seats) &&
      s.seats.length === s.players.length &&
      s.players.every((_, i) => s.seats.includes(i)),
    'Invalid seat order.',
  );
  s.players.forEach(member);
  validateSides(s.players.length, s.sides);
  if (s.board) {
    const b = s.board.state;
    const validID = (value: string) =>
      typeof value === 'string' && /^[a-z0-9-]{1,80}$/i.test(value);
    assert(
      validID(s.board.id) &&
        (s.board.lineage === undefined || validID(s.board.lineage)) &&
        typeof s.board.name === 'string' &&
        s.board.name.length <= 32 &&
        Number.isSafeInteger(s.board.edited),
      'Invalid table identity.',
    );
    if (s.spectator)
      assert(!s.personal && !s.entry && !b.show && !s.board.last, 'Non-public frame.');
    if (s.personal) {
      const p = s.personal;
      assert(
        p.id === s.me &&
          [p.played, p.wins, p.bet, p.net, p.best, p.worst, p.streak, p.place].every(
            Number.isSafeInteger,
          ) &&
          Number.isFinite(p.bb),
        'Invalid player results.',
      );
    }
    validate({
      rules: b.rules,
      players: b.players,
      dealer: b.dealer,
      seats: b.seats,
      sides: b.sides,
    });
    assert(
      b.players.length === s.players.length &&
        b.stage >= 0 &&
        b.stage <= 4 &&
        b.actor >= -1 &&
        b.actor < b.players.length,
      'Invalid table.',
    );
    conserve(b);
  }
}

export class Room {
  private links = new Map<string, Link>();
  private timer?: ReturnType<typeof setInterval>;
  private screen: Screen = {
    code: '',
    status: 'Connecting…',
    requests: [],
    error: '',
    closed: false,
    sending: false,
  };
  private listeners = new Set<() => void>();
  private stopped = false;
  private ending = false;
  private host?: RoomHost;
  private tickets = new Map<number, string>();
  private ticket?: string;
  get recovery() {
    return this.ticket;
  }
  transfer = new Handoff({
    snapshot: () => this.screen.snapshot,
    store: () => this.store,
    send: (peer, f) => this.send(peer, f),
    show: (transfer, error) => this.update({ transfer, ...(error ? { error } : {}) }),
    finish: (receiver, issue) => {
      if (this.ending || this.stopped) return;
      this.ending = true;
      if (!receiver)
        for (const [id, l] of this.links) if (l.joined) this.send(id, { kind: 'migrated' });
      setTimeout(() => {
        if (this.stopped) return;
        this.update({ migrated: receiver, transfer: undefined });
        this.close(
          issue ??
            (receiver
              ? 'Transfer complete. Open Saved Games and choose Reopen room to issue a fresh code.'
              : 'Host transferred. Ask the new host for the next code.'),
        );
      }, 200);
    },
  });
  confirmTransfer = () => {
    if (this.host && !this.stopped && !this.ending) this.transfer.confirm(this.host);
  };
  offer = (seat: number) =>
    this.manage((h) => {
      const id = h.successor(seat);
      this.transfer.offer(
        h,
        seat,
        this.links.get(id)!.wire!.check,
        bytesToHex(this.net.random().slice(0, 16)),
      );
    });
  private player?: Member;
  private watching = false;
  private deadline = 0;
  constructor(
    private net: Transport,
    private store: Store,
  ) {}
  view = () => this.screen;
  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };
  private update(patch: Partial<Screen>) {
    this.screen = { ...this.screen, ...patch };
    this.listeners.forEach((f) => f());
  }
  async start(options: Options) {
    try {
      let target = '';
      if ('join' in options) {
        this.ticket = options.token;
        this.watching = !!options.watch;
        this.player = member(options.player);
        const { code, address } = parseCode(options.join);
        this.update({ code });
        target = address;
      } else this.host = new RoomHost(options, this.store);
      this.deadline = Date.now() + 12000;
      this.timer = setInterval(() => this.tick(), 3000);
      const ip = await this.net.start(target, this.receive);
      if (this.stopped) return;
      if (this.host) {
        const code = createCode(ip, this.net.random()),
          display = createCode(ip, this.net.random());
        this.update({ code, display: display === code ? undefined : display });
        this.publish();
      }
    } catch (e) {
      this.close(
        this.host
          ? 'Could not open the room. Connect to private Wi-Fi and try again. ' + message(e)
          : 'Could not join. Check the room code and use the same Wi-Fi as the host.',
      );
    }
  }
  async end(solo: boolean) {
    if (this.ending || this.stopped) return;
    if (this.transfer.busy) return;
    this.host?.pause();
    this.ending = true;
    if (this.host && this.links.size) {
      for (const [id, link] of this.links) if (link.joined) this.send(id, { kind: 'ended', solo });
      // Give queued writes time to flush. Socket closure also ends a session if this message is missed.
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    this.stop();
  }
  stop = () => {
    if (this.stopped) return;
    this.stopped = true;
    clearInterval(this.timer);
    this.links.clear();
    this.net.stop();
  };
  private close(reason: string, canRetry = false) {
    if (this.stopped) return;
    this.stop();
    this.update({ closed: true, status: reason, sending: false, canRetry });
  }
  private tick() {
    this.transfer.tick();
    const now = Date.now();
    if (!this.host && !this.links.size && now > this.deadline)
      return this.close('Room unavailable. Check your code and Wi-Fi.');
    for (const [id, link] of this.links) {
      if (now - link.seen > 16000) this.disconnect(id);
      else if (link.wire && link.joined) this.send(id, { kind: 'ping' });
    }
  }
  private send(peer: string, data: unknown) {
    const wire = this.links.get(peer)?.wire;
    if (wire) this.net.send(peer, wire.seal(data));
  }
  private disconnect(peer: string) {
    if (!this.links.delete(peer)) return;
    this.transfer.interrupted(peer);
    this.net.drop(peer);
    if (!this.host)
      return this.close('Room disconnected. Check with the host and rejoin with your name.', true);
    this.host.leave(peer);
    this.publish();
  }
  private reject(peer: string, reason: string) {
    this.send(peer, { kind: 'denied', reason });
    this.host?.leave(peer);
    this.links.delete(peer);
    // Let the final explanation flush before closing the stream.
    setTimeout(() => {
      if (!this.stopped) this.net.drop(peer);
    }, 350);
    this.publish();
  }
  private publish() {
    if (!this.host) return;
    this.update({ snapshot: this.host.snapshot(), requests: this.host.requests });
    for (const [id, link] of this.links) {
      if (!link.joined) continue;
      const snapshot = this.host.snapshot(id);
      if (snapshot?.board?.clock) {
        const b = snapshot.board;
        const dt = Math.max(0, Date.now() - (b.since ?? Date.now()));
        snapshot.board = {
          ...b,
          clock: { ...b.clock!, turn: b.clock!.turn + dt, ms: b.clock!.ms + dt },
        };
      }
      if (snapshot) {
        let token;
        if (!snapshot.spectator) {
          if (!this.tickets.has(snapshot.me))
            this.tickets.set(snapshot.me, bytesToHex(this.net.random()));
          token = this.tickets.get(snapshot.me);
        }
        this.send(id, { kind: 'state', snapshot, token });
      }
    }
  }
  private receive = ({ peer, kind, data }: Packet) => {
    if (this.stopped || this.ending) return;
    if (kind === 'failed')
      return this.close('Room closed. Reopen the saved game on the host phone.');
    if (kind === 'close') return this.disconnect(peer);
    if (kind === 'open') {
      if (this.links.size >= 20 || !this.screen.code || peer === 'host') return this.net.drop(peer);
      const link: Link = { seen: Date.now(), joined: false };
      this.links.set(peer, link);
      if (this.host) {
        link.key = hello(this.net.random());
        this.net.send(peer, link.key.publicKey);
      }
      return;
    }
    const link = this.links.get(peer);
    if (!link) return;
    try {
      if (!link.wire && this.host && link.key) {
        link.wire = link.key.connect(data, this.screen.code, true);
        if (this.screen.display) link.alternate = link.key.connect(data, this.screen.display, true);
        link.key = undefined;
        return;
      }
      if (!link.wire && this.player) {
        const key = hello(this.net.random());
        link.wire = key.connect(data, this.screen.code, false);
        this.net.send(peer, key.publicKey);
        this.send(peer, {
          kind: 'join',
          player: this.player,
          watch: this.watching,
          token: this.ticket,
        });
        return;
      }
      let msg;
      try {
        msg = link.wire!.read(data);
      } catch (e) {
        if (!link.alternate || link.joined) throw e;
        link.wire = link.alternate;
        link.alternate = undefined;
        msg = link.wire.read(data);
        assert(msg.kind === 'join' && this.host, 'Invalid display.');
        this.host.watch(peer);
        link.joined = true;
        this.publish();
        return;
      }
      link.alternate = undefined;
      link.seen = Date.now();
      if (msg.kind === 'ping' && link.joined) return;
      if (msg.kind === 'transfer' && link.joined) {
        this.transfer.receive(peer, msg, link.wire!.check, this.host);
        return;
      }
      if (!this.host && msg.kind === 'migrated') {
        this.transfer.interrupted();
        if (!this.ending) this.close('Host transferred. Ask the new host for the next code.');
        return;
      }
      if (this.host && this.transfer.busy) {
        this.send(peer, { kind: 'error', reason: 'Host transfer in progress.' });
        return;
      }
      if (this.host) {
        if (!link.joined) {
          assert(msg.kind === 'join', 'Expected join.');
          try {
            assert(!msg.watch, 'Use the display code from the host.');
            const result = this.host.join(peer, msg.player);
            link.joined = true;
            if (result === 'pending') {
              const req = this.host.requests.find((r) => r.peer === peer)!;
              if (msg.token && this.tickets.get(req.seat) === msg.token) {
                this.host.approve(peer);
                this.tickets.delete(req.seat);
              } else this.send(peer, { kind: 'wait' });
            } else this.tickets.clear();
            this.publish();
          } catch (e) {
            this.reject(peer, message(e));
          }
          return;
        }
        if (msg.kind === 'cards') {
          try {
            this.host.cards(peer, msg.revision, msg.cmd);
            this.publish();
          } catch (e) {
            this.send(peer, { kind: 'error', reason: message(e) });
          }
          return;
        }
        assert(msg.kind === 'move', 'Unknown command.');
        try {
          this.host.play(peer, msg.revision, msg.action);
          this.publish();
        } catch (e) {
          this.send(peer, { kind: 'error', reason: message(e) });
          this.update({ error: message(e) });
        }
      } else {
        if (msg.kind === 'ended') {
          if (!msg.solo) this.update({ endedByHost: true });
          return this.close(
            msg.solo
              ? 'The host continued on one phone. Your chips are saved on that phone.'
              : 'The host closed the room. Use the new code and your name when the host reopens it.',
          );
        }
        if (msg.kind === 'denied') return this.close(String(msg.reason));
        if (msg.kind === 'error') return this.update({ error: String(msg.reason), sending: false });
        link.joined = true;
        if (msg.kind === 'wait')
          return this.update({ status: 'Waiting for the host to confirm your saved seat…' });
        assert(msg.kind === 'state', 'Unknown update.');
        checkSnapshot(msg.snapshot);
        assert(!!msg.snapshot.spectator === this.watching, 'Room role mismatch.');
        this.ticket = msg.token;
        if (msg.snapshot.board?.clock) msg.snapshot.board.since = Date.now();
        const next = msg.snapshot as Snapshot;
        this.update({
          snapshot: next,
          sending:
            this.screen.sending && next.board?.edited === this.screen.snapshot?.board?.edited,
        });
      }
    } catch {
      if (this.host) this.disconnect(peer);
      else this.close('Check the code and install FELTLINE 1.5 on every device.');
    }
  };
  cards = (cmd: CardCommand, revision: number) => {
    if (this.host) this.manage((h) => h.cards('host', revision, cmd));
    else if (!this.stopped)
      this.send(this.links.keys().next().value!, { kind: 'cards', cmd, revision });
  };
  act = (action: Action | number, revision: number) => {
    assert(!this.stopped && !this.ending && !this.transfer.busy, 'Room closed.');
    if (this.host) {
      const old = this.screen.snapshot!.players.length;
      this.host.play('host', revision, action);
      if (this.host.snapshot()!.players.length !== old) this.tickets.clear();
      this.publish();
    } else {
      const s = this.screen.snapshot;
      assert(
        !this.screen.sending && s && s.board?.state.actor === s.me && revision === s.board.edited,
        'Wait for your turn.',
      );
      this.update({ sending: true });
      this.send(this.links.keys().next().value!, { kind: 'move', revision, action });
    }
  };
  dismiss = () => this.update({ error: '' });
  manage = (fn: (host: RoomHost) => void) => {
    if (!this.host || this.stopped || this.transfer.busy || this.ending) return;
    try {
      if (!this.screen.snapshot?.board) this.tickets.clear();
      fn(this.host);
      this.publish();
    } catch (e) {
      this.update({ error: message(e) });
    }
  };
  remove = (seat: number) =>
    this.manage((h) => {
      const peer = h.remove(seat);
      this.tickets.clear();
      if (peer) this.reject(peer, 'The host removed you from the room.');
    });
  decide = (peer: string, yes: boolean) =>
    this.manage((h) => {
      if (yes) {
        const seat = h.requests.find((q) => q.peer === peer)?.seat;
        h.approve(peer);
        if (seat !== undefined) this.tickets.delete(seat);
      } else this.reject(peer, 'The host declined the seat request.');
    });
}
