import { assert, type Setup, type Action, type State } from '../engine/model';
export type RecordV1 = {
  version: 1;
  id: string;
  name: string;
  setup: Setup;
  events: Action[];
  cursor: number;
  edited: number;
};
export type Game = { record: RecordV1; state: State };
type Engine = { start: (s: Setup) => State; apply: (s: State, a: Action) => State };
export function replay(engine: Engine, r: RecordV1, cursor = r.cursor): Game {
  assert(
    r.version === 1 && Number.isInteger(cursor) && cursor >= 0 && cursor <= r.events.length,
    'Unsupported game version or invalid history.',
  );
  let state = engine.start(r.setup);
  for (let i = 0; i < cursor; i++) state = engine.apply(state, r.events[i]);
  return { record: { ...r, cursor }, state };
}
export function advance(engine: Engine, g: Game, a: Action): Game {
  const state = engine.apply(g.state, a);
  const { record: r } = g;
  return {
    state,
    record: { ...r, events: [...r.events.slice(0, r.cursor), a], cursor: r.cursor + 1 },
  };
}
