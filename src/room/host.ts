import { capacity } from '../engine/schedule';
import { cards, evaluate, holeCount, communityCount, type Show } from '../engine/cards';
import { pots } from '../engine/pots';
import { engine } from '../engine/game';
import {
  assert,
  board as streetCount,
  validRules,
  addSide,
  removeSide,
  placeSide,
  clockwise,
  type Rules,
  type Member,
  type Move,
  type Action,
} from '../engine/model';
import { tableReport, type PlayerStats } from '../storage/statistics';
import { replay, type Game, type RecordV1 } from '../storage/history';
import {
  boardOf,
  checkCommunity,
  publishCommunity,
  checkpoint,
  commit,
  type Board,
  type Store,
} from '../storage/play';

export type CreateRoom = { name: string; rules: Rules; player: Member } | { saved: RecordV1 };
export type CardCommand = {
  kind: 'street' | 'board' | 'hand' | 'manual' | 'settle';
  cards?: string[];
  generation?: number;
  review?: number;
};
export type Snapshot = {
  personal?: PlayerStats;
  community?: string[];
  spectator?: boolean;
  audience?: number;
  entry?: {
    board: string[];
    own?: string[];
    waiting: number[];
    review: number;
    preview?: Show;
    generation: number;
  };
  name: string;
  rules: Rules;
  players: Member[];
  seats: number[];
  sides?: number[];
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

function move(input: Move | { type: 'Draw'; count: number }): Action {
  if (input.type === 'Draw') return { type: 'Draw', count: input.count };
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
  private sides?: number[];
  private retired = false;
  successor(id: number) {
    const peer = this.seats[id]?.peer;
    assert(
      peer &&
        peer !== 'host' &&
        this.game &&
        this.board?.state.result &&
        !this.requests.length &&
        !this.retired,
      'Choose a connected player between hands.',
    );
    return peer;
  }
  transferable(id: number, target: string) {
    this.successor(id);
    this.pause();
    const r = this.game!.record;
    const record: RecordV1 = {
      ...r,
      id: target,
      lineage: r.lineage ?? r.id,
      roomHost: id,
      events: r.events.slice(0, r.cursor),
    };
    return JSON.stringify(record);
  }
  retire(id: number) {
    this.successor(id);
    const r = this.game!.record;
    assert(this.store.load(r.id).edited === r.edited, 'The game changed.');
    this.store.save({
      ...r,
      transferPending: true,
      retired: this.seats[id].member.name,
      edited: Math.max(Date.now(), r.edited + 1),
    });
    this.retired = true;
  }

  acknowledgeTransfer() {
    const r = this.store.load(this.game!.record.id);
    assert(this.retired && r.transferPending && r.retired, 'Transfer already acknowledged.');
    this.store.save({ ...r, transferPending: undefined });
  }
  private reports?: PlayerStats[];
  private viewers = new Set<string>();
  private tableCards?: string[];
  private holes: Record<number, string[]> = {};
  private generation = 0;
  private review = 0;
  watch(peer: string) {
    assert(
      peer !== 'host' &&
        this.find(peer) < 0 &&
        !this.requests.some((r) => r.peer === peer) &&
        this.viewers.size < 8,
      'Display unavailable.',
    );
    this.viewers.add(peer);
  }
  private clear() {
    this.holes = {};
    this.tableCards = undefined;
    this.generation++;
  }
  private entry(me: number) {
    if (!this.tableCards || !this.board) return;
    const s = this.board.state;
    const waiting = [...new Set(pots(s).list.flatMap((p) => p.eligible))].filter(
      (i) => !this.holes[i],
    );
    return {
      board: this.tableCards,
      own: this.holes[me],
      waiting,
      review: this.review,
      generation: this.generation,
      preview:
        me === this.find('host') && !waiting.length
          ? evaluate(s, this.tableCards, this.holes)
          : undefined,
    };
  }
  cards(peer: string, revision: number, cmd: CardCommand) {
    const player = this.find(peer),
      b = this.board;
    if (cmd.kind === 'street') {
      assert(
        peer === 'host' &&
          player >= 0 &&
          b &&
          this.game &&
          revision === b.edited &&
          !b.state.result &&
          b.state.stage >= 1 &&
          b.state.stage <= 3 &&
          communityCount(b.state.rules.variant),
        'Only the host can set the current street.',
      );
      const count = streetCount[b.state.stage];
      cards(cmd.cards, cmd.cards?.length === 0 ? 0 : count, b.state.rules.variant);
      publishCommunity(this.store, this.game, cmd.cards);
      return;
    }
    assert(
      b && b.edited === revision && b.state.stage === 4 && !b.state.result && player >= 0,
      'Showdown closed.',
    );
    const s = b.state,
      v = s.rules.variant;
    if (cmd.kind === 'hand') {
      assert(
        this.tableCards &&
          cmd.generation === this.generation &&
          pots(s).list.some((p) => p.eligible.includes(player)),
        'Check the current board.',
      );
      cards(cmd.cards, holeCount(v), v);
      const all = [
        ...this.tableCards,
        ...Object.entries(this.holes).flatMap(([i, h]) => (Number(i) === player ? [] : h)),
        ...cmd.cards,
      ];
      cards(all, all.length, v);
      this.holes[player] = cmd.cards.slice();
      this.review++;
      return;
    }
    assert(peer === 'host', 'Only the host can manage showdown.');
    if (cmd.kind === 'board') {
      cards(cmd.cards, communityCount(v), v);
      this.clear();
      this.tableCards = cmd.cards.slice();
    } else if (cmd.kind === 'manual') this.clear();
    else if (cmd.kind === 'settle') {
      const show = this.entry(player)?.preview;
      assert(
        show && this.game && cmd.review === this.review && cmd.generation === this.generation,
        'Check all cards first.',
      );
      const payout = { type: 'Resolve', show } as const;
      this.game = commit(this.store, this.game, payout);
      this.board = boardOf(this.game, payout);
      this.updateReports();
      this.clear();
    } else throw new Error('Invalid entry.');
  }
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
      assert(!r.retired, 'This game has a new host.');
      this.game = replay(engine, r);
      checkCommunity(r, this.game.state);
      assert(
        r.roomHost !== undefined && this.game.state.players[r.roomHost],
        'This is not a room save.',
      );
      this.name = r.name;
      this.rules = r.setup.rules;
      this.seats = this.game.state.players.map(({ name, color }, i) => ({
        member: { name, color },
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
    const spectator = this.viewers.has(peer);
    if (me < 0 && !spectator) return;
    const board =
      spectator && this.board
        ? { ...this.board, last: undefined, state: { ...this.board.state, show: undefined } }
        : this.board;
    const s = this.game?.state;
    return {
      me,
      spectator,
      community: this.board ? this.game?.record.community?.cards.slice() : undefined,
      personal: !spectator && this.board ? this.reports?.[me] : undefined,
      audience: this.viewers.size,
      entry: spectator ? undefined : this.entry(me),
      host: this.find('host'),
      dealer: s?.dealer ?? this.dealer,
      name: this.name,
      rules: s
        ? { ...this.rules, small: s.small, big: s.big, open: Math.max(s.big, s.rules.open) }
        : this.rules,
      players: this.seats.map((q) => q.member),
      seats: s?.seats ?? this.seats.map((_, i) => i),
      sides: s ? s.sides : this.sides,
      connected: this.seats.map((q) => !!q.peer),
      required: this.seats.map(
        (_, i) =>
          !s || (!s.players[i].away && (!!s.players[i].stack || (!s.result && !s.players[i].out))),
      ),
      savedHand: s?.hand,
      board,
    };
  }
  join(peer: string, player: Member) {
    assert(
      peer &&
        !this.viewers.has(peer) &&
        peer !== 'host' &&
        this.find(peer) < 0 &&
        !this.requests.some((q) => q.peer === peer),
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
    assert(this.seats.length < capacity(this.rules), 'The room is full.');
    this.seats.push({ member: m, peer });
    if (this.sides) this.position(addSide(this.sides));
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
    this.viewers.delete(peer);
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
    this.sides = removeSide(this.seats.length, this.sides, i);
    this.seats.splice(i, 1);
    if (i <= this.dealer) this.dealer = Math.max(0, this.dealer - 1);
    return peer;
  }
  private position(sides: number[]) {
    const old = this.seats;
    const next = clockwise(old, sides);
    this.seats = next.items;
    this.sides = next.sides;
    this.dealer = this.seats.indexOf(old[this.dealer]);
    this.requests = this.requests.map((q) => ({ ...q, seat: this.seats.indexOf(old[q.seat]) }));
  }
  arrange(from: number, to: number, side?: number) {
    assert(
      !this.game && !this.requests.length && this.seats[from] && this.seats[to],
      'Seats are locked.',
    );
    if (side !== undefined) {
      assert(from === to, 'Invalid seat.');
      return this.position(placeSide(this.seats.length, this.sides, from, side));
    }
    [this.seats[from], this.seats[to]] = [this.seats[to], this.seats[from]];
  }
  button(id: number) {
    assert(!this.game && this.seats[id], 'The dealer is locked.');
    this.dealer = id;
  }
  private updateReports() {
    if (this.game)
      this.reports = tableReport(this.game.record).players.map((q) => ({
        ...q,
        trend: q.trend.slice(-101),
      }));
  }
  pause() {
    if (!this.retired && this.game && this.board) checkpoint(this.store, this.game);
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
          sides: lobby.sides,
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
    this.game.since = Date.now();
    this.board = boardOf(this.game);
    this.updateReports();
  }
  play(peer: string, revision: number, input: Action | number) {
    assert(!this.retired && this.board && this.game, 'The game has not started.');
    assert(this.board.edited === revision, 'The turn changed. Check the table.');
    const player = this.find(peer);
    assert(player >= 0, 'Join the table first.');
    const action = peer === 'host' ? input : move(input as Move);
    if (typeof action === 'number')
      assert(Math.abs(action - this.board.cursor) === 1, 'Invalid undo.');
    else if (['Draw', 'Check', 'Call', 'All-in', 'Fold', 'Raise', 'Bet'].includes(action.type))
      assert(this.board.state.actor === player, 'Wait for your turn.');
    assert(typeof action === 'number' || action.type !== 'Resolve', 'Use the card review.');
    if (typeof action !== 'number' && action.type === 'Next')
      assert(
        this.game.state.players.every((p, i) => !p.stack || p.away || this.seats[i].peer),
        'Wait for remaining players or mark them sitting out.',
      );
    if (
      typeof action === 'number' &&
      action < this.board.cursor &&
      this.game.record.events[action]?.type === 'Register'
    ) {
      assert(
        !this.seats.at(-1)?.peer,
        'The late player must disconnect before undoing registration.',
      );
    }
    this.game = commit(this.store, this.game, action);
    const players = this.game.state.players;
    this.seats = players.map(
      (p, i) => this.seats[i] ?? { member: { name: p.name, color: p.color } },
    );
    this.requests = this.requests.filter((q) => !!players[q.seat]);
    this.clear();
    if (this.game.state.result || typeof action === 'number') this.updateReports();
    this.board = boardOf(this.game, typeof action === 'number' ? undefined : action);
  }
}
