import { assert, type Setup, type Action, type State } from '../engine/model';
type RecordedAction = Exclude<Action, { type: 'Award' }> | { type: 'Award'; ranked?: true };
export type RecordV1 = {
  version: 1;
  id: string;
  name: string;
  roomHost?: number;
  // Only cards explicitly published by the host during the current hand.
  community?: { hand: number; cards: string[] };
  retired?: string;
  transferPending?: boolean;
  lineage?: string;
  clock?: import('../engine/schedule').Clock;
  setup: Setup;
  events: RecordedAction[];
  cursor: number;
  edited: number;
};
export type Game = { since?: number; record: RecordV1; state: State };
type Engine = { start: (s: Setup) => State; apply: (s: State, a: Action) => State };
// In 1.0 ranks were notes. Replaying a paid hand with the newer rule could change
// stacks, which could invalidate every later event in the same game.
export function restoreEvent(engine: Engine, s: State, a: RecordedAction): State {
  if (a.type === 'Award' && !a.ranked) {
    const paid = engine.apply({ ...s, categories: {} }, a);
    return { ...paid, categories: s.categories };
  }
  return engine.apply(s, a);
}
export function replay(
  engine: Engine,
  r: RecordV1,
  cursor = r.cursor,
  visit?: (before: State, action: Action, after: State) => void,
): Game {
  assert(
    r.version === 1 && Number.isInteger(cursor) && cursor >= 0 && cursor <= r.events.length,
    'Unsupported game version or invalid history.',
  );
  let state = engine.start(r.setup);
  for (let i = 0; i < cursor; i++) {
    const next = restoreEvent(engine, state, r.events[i]);
    visit?.(state, r.events[i], next);
    state = next;
  }
  return { record: { ...r, cursor }, state };
}
export function advance(engine: Engine, g: Game, a: Action): Game {
  const state = engine.apply(g.state, a);
  const { record: r } = g;
  const event: RecordedAction = a.type === 'Award' ? { type: 'Award', ranked: true } : a;
  return {
    state,
    record: { ...r, events: [...r.events.slice(0, r.cursor), event], cursor: r.cursor + 1 },
  };
}
