import { assert, type Action, type Member, validate } from '../engine/model';
import { conserve } from '../engine/pots';
import type { Store } from '../storage/play';
import { RoomHost, member, type CreateRoom, type Request, type Snapshot } from './host';
import { channel, challenge, createCode, parseCode, type Transport, type Packet } from './protocol';

export type Options = CreateRoom | { join: string; player: Member };
type Link = { wire?: ReturnType<typeof channel>; seen: number; joined: boolean };
type Screen = {
  code: string;
  snapshot?: Snapshot;
  requests: Request[];
  error: string;
  status: string;
  closed: boolean;
  canRetry?: boolean;
  sending: boolean;
};
export function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

function checkSnapshot(s: Snapshot) {
  assert(
    s?.players?.[s.me] && s.players[s.host] && Array.isArray(s.connected) && s.players.length <= 10,
    'Invalid room.',
  );
  s.players.forEach(member);
  if (s.board) {
    const b = s.board.state;
    validate({ rules: b.rules, players: b.players, dealer: b.dealer, seats: b.seats });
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
  private player?: Member;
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
        this.update({ code: createCode(ip, this.net.random()) });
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
      if (snapshot) this.send(id, { kind: 'state', snapshot });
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
        const hello = challenge(this.net.random());
        link.wire = channel(this.screen.code, hello, true);
        this.net.send(peer, hello);
      }
      return;
    }
    const link = this.links.get(peer);
    if (!link) return;
    try {
      if (!link.wire && this.player) {
        link.wire = channel(this.screen.code, data, false);
        this.send(peer, { kind: 'join', player: this.player });
        return;
      }
      const msg = link.wire!.read(data);
      link.seen = Date.now();
      if (msg.kind === 'ping' && link.joined) return;
      if (this.host) {
        if (!link.joined) {
          assert(msg.kind === 'join', 'Expected join.');
          try {
            const result = this.host.join(peer, msg.player);
            link.joined = true;
            if (result === 'pending') this.send(peer, { kind: 'wait' });
            this.publish();
          } catch (e) {
            this.reject(peer, message(e));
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
        if (msg.kind === 'ended')
          return this.close(
            msg.solo
              ? 'The host continued on one phone. Your chips are saved on that phone.'
              : 'The host closed the room. Use the new code and your name when the host reopens it.',
          );
        if (msg.kind === 'denied') return this.close(String(msg.reason));
        if (msg.kind === 'error') return this.update({ error: String(msg.reason), sending: false });
        link.joined = true;
        if (msg.kind === 'wait')
          return this.update({ status: 'Waiting for the host to confirm your saved seat…' });
        assert(msg.kind === 'state', 'Unknown update.');
        checkSnapshot(msg.snapshot);
        const next = msg.snapshot as Snapshot;
        this.update({
          snapshot: next,
          sending:
            this.screen.sending && next.board?.edited === this.screen.snapshot?.board?.edited,
        });
      }
    } catch {
      if (this.host) this.disconnect(peer);
      else this.close('The code or game version did not match. Check with the host.');
    }
  };
  act = (action: Action | number, revision: number) => {
    assert(!this.stopped && !this.ending, 'Room closed.');
    if (this.host) {
      this.host.play('host', revision, action);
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
    if (!this.host || this.stopped) return;
    try {
      fn(this.host);
      this.publish();
    } catch (e) {
      this.update({ error: message(e) });
    }
  };
  remove = (seat: number) =>
    this.manage((h) => {
      const peer = h.remove(seat);
      if (peer) this.reject(peer, 'The host removed you from the room.');
    });
  decide = (peer: string, yes: boolean) =>
    this.manage((h) => {
      if (yes) h.approve(peer);
      else this.reject(peer, 'The host declined the seat request.');
    });
}
