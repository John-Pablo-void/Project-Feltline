import { initialClock, tick, isTimed, type Clock } from '../engine/schedule';
import { engine } from '../engine/game';
import { cards, communityCount } from '../engine/cards';
import { assert, board, type Action, type State } from '../engine/model';
import { advance, replay, type RecordV1, type Game } from './history';

export type Store = {
  exists?: (id: string) => boolean;
  stage?: (key: string, r: RecordV1) => void;
  discard?: (key: string) => void;
  load: (id: string) => RecordV1;
  save: (r: RecordV1) => void;
};
export type Board = Pick<RecordV1, 'id' | 'name' | 'cursor' | 'edited'> & {
  lineage?: string;
  clock?: Clock;
  since?: number;
  state: State;
  undone: number;
  last?: Action;
};
export function boardOf({ state, record: r, since }: Game, last?: Action): Board {
  return {
    state,
    lineage: r.lineage,
    clock: isTimed(state.rules) ? (r.clock ?? initialClock(state)) : undefined,
    since,
    id: r.id,
    name: r.name,
    cursor: r.cursor,
    edited: r.edited,
    undone: r.events.length - r.cursor,
    last,
  };
}
// A board annotation is independent of betting. Publishing a turn card must
// not consume the actor's clock, clear redo or invalidate an in-flight bet.
export function checkCommunity(record: RecordV1, state: State) {
  const saved = record.community;
  if (saved === undefined) return;
  const count = saved?.cards?.length;
  assert(
    saved?.hand === state.hand &&
      !state.result &&
      communityCount(state.rules.variant) &&
      count >= 3 &&
      count <= board[state.stage],
    'Invalid community cards for this hand.',
  );
  cards(saved.cards, count, state.rules.variant);
}
export function publishCommunity(store: Store, g: Game, list: string[]) {
  const r = g.record;
  assert(!r.retired && store.load(r.id).edited === r.edited, 'Save changed. Reopen this table.');
  const record = {
    ...r,
    community: list.length ? { hand: g.state.hand, cards: list.slice() } : undefined,
    edited: Math.max(Date.now(), r.edited + 1),
  };
  checkCommunity(record, g.state);
  store.save(record);
  g.record = record;
}
// Both local play and hosted games commit before any phone sees the next state.
export function commit(store: Store, g: Game, item: Action | number) {
  const r = g.record;
  assert(!r.retired, 'This game has a new host.');
  const now = Date.now();
  const elapsed = Math.max(0, now - (g.since ?? now));
  const time = r.clock ?? initialClock(g.state);
  if (
    g.state.rules.tournament &&
    typeof item !== 'number' &&
    (item.type === 'Next' || item.type === 'Register')
  )
    item = { ...item, elapsed: time.ms + elapsed };
  const next = typeof item === 'number' ? replay(engine, r, item) : advance(engine, g, item);
  assert(
    r.roomHost === undefined || next.state.players[r.roomHost],
    'Transfer the host role before undoing this entry.',
  );
  assert(store.load(r.id).edited === r.edited, 'Save changed. Reopen this table from Saved Games.');
  if (isTimed(g.state.rules)) {
    const changed =
      typeof item === 'number' ||
      g.state.actor !== next.state.actor ||
      g.state.stage !== next.state.stage ||
      next.state.hand !== g.state.hand;
    const clock = tick(time, elapsed, g.state, changed);
    if (clock.banks.length < next.state.players.length)
      clock.banks.push((g.state.rules.bank ?? 0) * 1000);
    clock.banks.length = next.state.players.length;
    next.record.clock = clock;
    next.since = now;
  }
  if (r.community) {
    // Undoing a street must never expose undealt cards, even after a redo.
    const count = board[next.state.stage];
    next.record.community =
      r.community.hand === next.state.hand && !next.state.result && count >= 3
        ? { hand: next.state.hand, cards: r.community.cards.slice(0, count) }
        : undefined;
  }
  next.record.edited = Math.max(Date.now(), r.edited + 1);
  store.save(next.record);
  return next;
}
export function checkpoint(store: Store, g: Game) {
  if (!isTimed(g.state.rules) || !g.since) return;
  const r = g.record,
    now = Date.now();
  assert(store.load(r.id).edited === r.edited, 'The saved table changed.');
  const clock = tick(r.clock ?? initialClock(g.state), Math.max(0, now - g.since), g.state, false);
  const record = { ...r, clock, edited: Math.max(now, r.edited + 1) };
  store.save(record);
  g.record = record;
  g.since = now;
}
