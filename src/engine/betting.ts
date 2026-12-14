import { assert, type State, type Move, type Player } from './model';
import { drawing } from './schedule';
import { canAct, committed } from './pots';
export function legal(s: State) {
  const p = s.players[s.actor];
  assert(p && canAct(p) && s.stage < 4 && !s.result && !drawing(s), 'Betting is closed.');
  const chips = p.stack + p.street;
  const call = Math.min(p.stack, s.highest - p.street);
  const max =
    s.rules.variant === 'Omaha' ? Math.min(chips, s.highest + committed(s) + call) : chips;
  const min = s.highest + s.increment;
  const reopened = p.actedAt === null || s.highest - p.actedAt >= s.increment;
  const raise = reopened && s.players.some((q, i) => i !== s.actor && canAct(q)) && max > s.highest;
  return {
    call,
    min,
    max,
    reopened,
    raise: raise && max >= min,
    all: chips <= max && (raise || chips <= s.highest),
    kind: s.highest ? ('Raise' as const) : ('Bet' as const),
  };
}
export function quote(s: State, value: number, by: boolean) {
  const l = legal(s),
    p = s.players[s.actor];
  const to = value + (by ? s.highest : 0);
  const valid = Number.isSafeInteger(to) && l.raise && to >= l.min && to <= l.max;
  return {
    ...l,
    to,
    add: to - p.street,
    remaining: p.street + p.stack - to,
    valid,
    lower: by ? s.increment : l.min,
    upper: by ? l.max - s.highest : l.max,
  };
}
export function commit(p: Player, amount: number) {
  assert(Number.isSafeInteger(amount) && amount >= 0 && amount <= p.stack, 'Invalid chip amount.');
  p.stack -= amount;
  p.street += amount;
  p.total += amount;
}
export function bet(s: State, a: Move) {
  const l = legal(s),
    p = s.players[s.actor];
  switch (a.type) {
    case 'Fold':
      p.fold = true;
      break;
    case 'Check':
      assert(!l.call, 'Match the bet first.');
      break;
    case 'Call':
      assert(l.call > 0, 'No bet to call.');
      commit(p, l.call);
      break;
    case 'All-in':
      assert(l.all, 'Betting has not reopened.');
      commit(p, p.stack);
      break;
    case 'Raise':
    case 'Bet': {
      const q = quote(s, a.to, false);
      assert(q.valid && a.type === l.kind, 'Invalid bet. Use the all-in action for a short stack.');
      commit(p, q.add);
      break;
    }
    default:
      throw new Error('Unknown action.');
  }
  if (p.street > s.highest) {
    const increase = p.street - s.highest;
    if (increase >= s.increment) s.increment = increase;
    s.highest = p.street;
  }
  p.actedAt = p.street;
}
