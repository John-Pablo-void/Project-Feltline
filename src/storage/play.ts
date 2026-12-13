import { engine } from '../engine/game';
import { assert, type Action, type State } from '../engine/model';
import { advance, replay, type RecordV1, type Game } from './history';

export type Store = { load: (id: string) => RecordV1; save: (r: RecordV1) => void };
export type Board = Pick<RecordV1, 'id' | 'name' | 'cursor' | 'edited'> & {
  state: State;
  undone: number;
  last?: Action;
};
export function boardOf({ state, record: r }: Game, last?: Action): Board {
  return {
    state,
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
  const next = typeof item === 'number' ? replay(engine, r, item) : advance(engine, g, item);
  assert(store.load(r.id).edited === r.edited, 'Save changed. Reopen this table from Saved Games.');
  next.record.edited = Math.max(Date.now(), r.edited + 1);
  store.save(next.record);
  return next;
}
