import { engine } from '../engine/game';
import { type Action, assert, type State } from '../engine/model';
import { replay, type RecordV1 } from './history';
import { describe } from './journal';
export function frames(r: RecordV1, hand: number) {
  type Frame = { s: State; label: string; actor: number; action?: Action };
  const list: Frame[] = [];
  const { state } = replay(engine, r, r.cursor, (s, a, next) => {
    if (next.hand !== hand || (s.result && next.hand === s.hand)) return;
    if (a.type === 'Next') return;
    if (!list.length)
      list.push({ s, label: 'Deal · blinds ' + s.small + ' / ' + s.big, actor: -1 });
    list.push({
      s: next,
      label: a.type === 'Resolve' ? 'Winning hands' : describe(s, a, next),
      actor: s.actor,
      action: a,
    });
  });
  assert(list.length && list.at(-1)?.s.result && state.hand >= hand, 'This hand has not finished.');
  return list;
}
