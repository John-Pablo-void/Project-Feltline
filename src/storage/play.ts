import { initialClock, tick, isTimed, type Clock } from '../engine/schedule';
import { engine } from '../engine/game';
import { assert, type Action, type State } from '../engine/model';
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
