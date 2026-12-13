import { engine } from '../engine/game';
import {
  assert,
  validRules,
  type Rules,
  type Member,
  type Move,
  type Action,
} from '../engine/model';
import { replay, type Game, type RecordV1 } from '../storage/history';
import { boardOf, commit, type Board, type Store } from '../storage/play';

export type CreateRoom = { name: string; rules: Rules; player: Member } | { saved: RecordV1 };
export type Snapshot = {
  name: string;
  rules: Rules;
  players: Member[];
  seats: number[];
  connected: boolean[];
  host: number;
  dealer: number;
  me: number;
  board?: Board;
  savedHand?: number;
  required: boolean[];
};
type Seat = { member: Member; peer?: string };
export type Request = { peer: string; seat: number; name: string };

export function member(input: Member): Member {
  assert(
    typeof input?.name === 'string' &&
      input.name.trim().length > 0 &&
      input.name.length <= 24 &&
      !/[\u0000-\u001f]/u.test(input.name),
    'Enter a player name up to 24 characters.',
  );
  assert(
    typeof input.color === 'string' && /^#[0-9a-f]{6}$/i.test(input.color),
    'Choose a colour.',
  );
  return { name: input.name.trim(), color: input.color };
}

function move(input: Move): Move {
  switch (input?.type) {
    case 'Check':
    case 'Call':
    case 'All-in':
    case 'Fold':
      return { type: input.type };
    case 'Raise':
    case 'Bet':
      assert(Number.isSafeInteger(input.to), 'Enter a whole number.');
      return { type: input.type, to: input.to };
    default:
      throw new Error('Only the host can manage the table.');
  }
}

// Only this phone owns the record. Socket identities never come from guest messages.
export class RoomHost {
  private seats: Seat[];
  private game?: Game;
  private board?: Board;
  private dealer = 0;
  private name: string;
  private rules: Rules;
  requests: Request[] = [];

  constructor(
    options: CreateRoom,
    private store: Store,
  ) {
    if ('saved' in options) {
      const r = options.saved;
      this.game = replay(engine, r);
      assert(r.roomHost !== undefined && r.setup.players[r.roomHost], 'This is not a room save.');
      this.name = r.name;
      this.rules = r.setup.rules;
      this.seats = r.setup.players.map((member, i) => ({
        member,
        peer: i === r.roomHost ? 'host' : undefined,
      }));
      this.dealer = this.game.state.dealer;
    } else {
      validRules(options.rules);
      this.name = options.name.trim();
      assert(this.name && this.name.length <= 32, 'Enter a table name.');
      this.rules = options.rules;
      this.seats = [{ member: member(options.player), peer: 'host' }];
    }
  }

  private find(peer: string) {
    return this.seats.findIndex((seat) => seat.peer === peer);
  }
  snapshot(peer = 'host'): Snapshot | undefined {
    const me = this.find(peer);
    if (me < 0) return;
    const s = this.game?.state;
    return {
      me,
      host: this.find('host'),
      dealer: s?.dealer ?? this.dealer,
      name: this.name,
      rules: s
        ? { ...this.rules, small: s.small, big: s.big, open: Math.max(s.big, s.rules.open) }
        : this.rules,
      players: this.seats.map((q) => q.member),
      seats: s?.seats ?? this.seats.map((_, i) => i),
      connected: this.seats.map((q) => !!q.peer),
      required: this.seats.map(
        (_, i) => !s || !!s.players[i].stack || (!s.result && !s.players[i].out),
      ),
      savedHand: s?.hand,
      board: this.board,
    };
  }
  join(peer: string, player: Member) {
    assert(
      peer && peer !== 'host' && this.find(peer) < 0 && !this.requests.some((q) => q.peer === peer),
      'Already connected.',
    );
    const m = member(player);
    const seat = this.seats.findIndex((q) => q.member.name.toLowerCase() === m.name.toLowerCase());
    if (seat >= 0) {
      assert(!this.seats[seat].peer, 'That name is already in use.');
      assert(
        !this.requests.some((q) => q.seat === seat),
        'The host is reviewing a request for this seat.',
      );
      this.requests = [...this.requests, { peer, seat, name: this.seats[seat].member.name }];
      return 'pending';
    }
    assert(!this.game, 'Use the same player name as in the saved game.');
    assert(this.seats.length < 10, 'The room is full.');
    this.seats.push({ member: m, peer });
    return 'joined';
  }
  approve(peer: string) {
    const req = this.requests.find((r) => r.peer === peer);
    assert(req && !this.seats[req.seat].peer, 'This request expired.');
    this.seats[req.seat].peer = peer;
    this.requests = this.requests.filter((q) => q.peer !== peer);
  }
  leave(peer: string) {
    if (peer === 'host') return;
    const i = this.find(peer);
    if (i >= 0) this.seats[i].peer = undefined;
    this.requests = this.requests.filter((q) => q.peer !== peer);
  }
  remove(i: number) {
    assert(
      !this.game && !this.requests.length && this.seats[i] && this.seats[i].peer !== 'host',
      'Cannot remove this player.',
    );
    const peer = this.seats[i].peer;
    this.seats.splice(i, 1);
    if (i <= this.dealer) this.dealer = Math.max(0, this.dealer - 1);
    return peer;
  }
  arrange(from: number, to: number) {
    assert(
      !this.game && !this.requests.length && this.seats[from] && this.seats[to],
      'Seats are locked.',
    );
    [this.seats[from], this.seats[to]] = [this.seats[to], this.seats[from]];
  }
  button(id: number) {
    assert(!this.game && this.seats[id], 'The dealer is locked.');
    this.dealer = id;
  }
  start() {
    assert(!this.board, 'Already playing.');
    const lobby = this.snapshot()!;
    assert(lobby.players.length >= 2, 'Wait for another player.');
    assert(
      lobby.connected.every((v, i) => v || !lobby.required[i]),
      'Wait for everyone to reconnect.',
    );
    if (!this.game) {
      const edited = Date.now();
      const record: RecordV1 = {
        version: 1,
        id: edited.toString(36),
        name: this.name,
        roomHost: lobby.host,
        edited,
        cursor: 0,
        events: [],
        setup: {
          players: lobby.players,
          seats: lobby.players.map((_, i) => i),
          dealer: this.dealer,
          rules: this.rules,
        },
      };
      const game = replay(engine, record);
      this.store.save(record);
      this.game = game;
    } else
      assert(
        this.store.load(this.game.record.id).edited === this.game.record.edited,
        'The save changed. Reopen the room.',
      );
    this.board = boardOf(this.game);
  }
  play(peer: string, revision: number, input: Action | number) {
    assert(this.board && this.game, 'The game has not started.');
    assert(this.board.edited === revision, 'The turn changed. Check the table.');
    const player = this.find(peer);
    assert(player >= 0, 'Join the table first.');
    const action = peer === 'host' ? input : move(input as Move);
    if (typeof action === 'number')
      assert(Math.abs(action - this.board.cursor) === 1, 'Invalid undo.');
    else if (['Check', 'Call', 'All-in', 'Fold', 'Raise', 'Bet'].includes(action.type))
      assert(this.board.state.actor === player, 'Wait for your turn.');
    this.game = commit(this.store, this.game, action);
    this.board = boardOf(this.game, typeof action === 'number' ? undefined : action);
  }
}
