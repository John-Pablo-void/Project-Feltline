import { capacity, type Competition } from './schedule';
import type { Variant, Show } from './cards';
export type Rules = {
  variant?: Variant;
  turnSeconds?: number;
  bank?: number;
  tournament?: Competition;
  stack: number;
  small: number;
  big: number;
  open: number;
  rotate: boolean;
  mode: 'Off' | 'Fixed' | 'Multiplier';
  step: number;
  percent: number;
  every: number;
};
export const standard: Rules = {
  stack: 1000,
  small: 5,
  big: 10,
  open: 10,
  rotate: true,
  mode: 'Off',
  step: 5,
  percent: 200,
  every: 10,
};
export type Member = { name: string; color: string };
export type Setup = {
  rules: Rules;
  players: Member[];
  seats: number[];
  sides?: number[];
  dealer: number;
};
export const streets = ['Pre-flop', 'Flop', 'Turn', 'River', 'Showdown'] as const;
export const board = [0, 3, 4, 5, 5];
export const ranks = [
  ['Royal Flush', 'A, K, Q, J, 10 of one suit.'],
  ['Straight Flush', 'Five consecutive ranks, all one suit.'],
  ['Four of a Kind', 'Four equal ranks and a kicker.'],
  ['Full House', 'Three of a kind plus a pair.'],
  ['Flush', 'Five of one suit, ranked from the top.'],
  ['Straight', 'Five consecutive ranks. A can be low in A–5.'],
  ['Three of a Kind', 'Three equal ranks and two kickers.'],
  ['Two Pair', 'Two distinct pairs and one kicker.'],
  ['One Pair', 'Two equal ranks and three kickers.'],
  ['High Card', 'No combination. Compare highest cards first.'],
];
export type Player = Member & {
  away?: boolean;
  addon?: boolean;
  draw?: number;
  stack: number;
  street: number;
  total: number;
  fold: boolean;
  out: boolean;
  actedAt: number | null;
};
export type Pot = { amount: number; eligible: number[] };
export type Payment = { id: number; amount: number };
export type Result = { pots: Payment[][]; won: number[]; delta: number[]; uncontested: boolean };
export type State = {
  rules: Rules;
  extra?: number;
  ante?: number;
  players: Player[];
  seats: number[];
  sides?: number[];
  dealer: number;
  sb: number;
  bb: number;
  hand: number;
  level: number;
  small: number;
  big: number;
  stage: number;
  actor: number;
  highest: number;
  increment: number;
  picks: number[][];
  categories: Record<number, number>;
  result: Result | null;
  show?: Show;
  refund: Payment | null;
};
export type Move =
  { type: 'Fold' | 'Check' | 'Call' | 'All-in' } | { type: 'Bet' | 'Raise'; to: number };
export type Action =
  | Move
  | { type: 'Seat'; id: number; slot: number; side?: number }
  | { type: 'Pick'; pot: number; id: number }
  | { type: 'Rank'; id: number; rank: number }
  | { type: 'Resolve'; show: Show }
  | { type: 'Award' }
  | { type: 'Next'; elapsed?: number }
  | { type: 'Draw'; count: number }
  | { type: 'Break'; id: number; away: boolean }
  | { type: 'Buy'; id: number; kind: 'rebuy' | 'addon' }
  | { type: 'Register'; player: Member; elapsed: number }
  | { type: 'Reveal' };
export function assert(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}
// Aim for about 100 big blinds per player, keeping a legal 1/2 minimum.
export function suggestedBets(stack: number) {
  const big = Math.max(2, Math.round(stack / 100));
  return { small: Math.floor(big / 2), big, open: big };
}
export function validRules(r: Rules) {
  const bounded = (x: number, limit = 1000000) => Number.isSafeInteger(x) && x >= 0 && x <= limit;
  assert(
    !r.variant || ['Hold’em', 'Short Deck', 'Omaha', 'Five-Card Draw'].includes(r.variant),
    'Unknown poker variant.',
  );
  assert(
    bounded(r.turnSeconds ?? 0, 3600) && bounded(r.bank ?? 0, 3600),
    'Use timers up to 3,600 seconds.',
  );
  const t = r.tournament;
  if (t) {
    assert(
      Array.isArray(t.levels) &&
        t.levels.length > 0 &&
        t.levels.length <= 24 &&
        bounded(t.late, t.levels.length) &&
        bounded(t.rebuy) &&
        bounded(t.addon),
      'Check tournament options.',
    );
    for (const l of t.levels)
      assert(
        bounded(l.small) &&
          l.small > 0 &&
          bounded(l.big) &&
          l.big > l.small &&
          bounded(l.minutes, 1440) &&
          l.minutes > 0 &&
          bounded(l.ante) &&
          bounded(l.rest, 240),
        'Check each level, blind and duration.',
      );
    assert(t.levels[0].big === r.big && t.levels[0].small === r.small, 'First blinds must match.');
  }

  for (const key of ['stack', 'small', 'big', 'open', 'step', 'percent', 'every'] as const) {
    assert(
      Number.isSafeInteger(r[key]) && r[key] > 0 && r[key] <= 1000000,
      'Enter whole numbers from 1 to 1,000,000.',
    );
  }
  assert(r.big > r.small && r.stack >= r.big, 'Use small blind < big blind ≤ stack.');
  assert(
    r.open >= r.big && r.open <= r.stack,
    'Opening minimum must be between big blind and stack.',
  );
  assert(
    ['Fixed', 'Multiplier', 'Off'].includes(r.mode) && typeof r.rotate === 'boolean',
    'Invalid blind options.',
  );
  assert(
    r.percent >= 101 && r.percent <= 1000,
    'Multiplier must be 101–1000% of the previous level.',
  );
}
export function validate(s: Setup) {
  validRules(s.rules);
  assert(Array.isArray(s.players) && Array.isArray(s.seats), 'Invalid seats.');
  const n = s.players.length;
  assert(
    n >= 2 && n <= capacity(s.rules),
    'Seat 2–' + capacity(s.rules) + ' players for this variant.',
  );
  validateSides(n, s.sides);
  assert(s.players[s.dealer] && Number.isInteger(s.dealer), 'Choose a dealer.');
  assert(
    s.seats.length === n && s.players.every((_, i) => s.seats.includes(i)),
    'Each seat needs one player.',
  );
  assert(
    s.players.every(
      (p) =>
        typeof p.name === 'string' &&
        p.name.trim() &&
        p.name.length <= 24 &&
        typeof p.color === 'string' &&
        /^#[a-f0-9]{6}$/i.test(p.color),
    ),
    'Enter names and six-digit hex colours.',
  );
  assert(
    new Set(s.players.map((p) => p.name.trim().toLowerCase())).size === n,
    'Give each player a different name.',
  );
}
// Seat numbers stay dense for the betting engine. Small tables can leave
// gaps around the physical table, numbered clockwise starting at the top.
export const sideNames = ['Top', 'Right', 'Bottom', 'Left'] as const;
export function sidesOf(n: number, sides?: number[]) {
  return sides ?? (n === 2 ? [1, 3] : n === 3 ? [0, 1, 3] : undefined);
}
export function validateSides(n: number, sides?: number[]) {
  if (sides === undefined) return;
  assert(
    (n === 2 || n === 3) &&
      Array.isArray(sides) &&
      sides.length === n &&
      new Set(sides).size === n &&
      sides.every((v) => Number.isInteger(v) && v >= 0 && v < 4),
    'Invalid table sides.',
  );
}
export function placeSide(n: number, sides: number[] | undefined, slot: number, side: number) {
  const before = sidesOf(n, sides);
  assert(
    before && Number.isInteger(slot) && before[slot] !== undefined && !before.includes(side),
    'Choose an empty side.',
  );
  const next = before.slice();
  next[slot] = side;
  validateSides(n, next);
  return next;
}
// At setup the roster itself defines clockwise betting order. Once a game
// begins only visual seats move, so a player never inherits someone else's turn.
export function clockwise<T>(items: T[], sides: number[]) {
  const order = items.map((_, i) => i).sort((a, b) => sides[a] - sides[b]);
  return {
    items: order.map((i) => items[i]),
    sides: items.length === 4 ? undefined : order.map((i) => sides[i]),
  };
}
export function removeSide(n: number, sides: number[] | undefined, slot: number) {
  if (n < 3 || n > 4) return undefined;
  const before = n === 4 ? [0, 1, 2, 3] : sidesOf(n, sides);
  return before?.filter((_, i) => i !== slot);
}
export function addSide(sides: number[]) {
  const free = sideNames.findIndex((_, i) => !sides.includes(i));
  return [...sides, free];
}
export function swap(seats: number[], id: number, slot: number) {
  const a = seats.indexOf(id),
    b = seats[slot];
  assert(a >= 0 && Number.isInteger(slot) && b !== undefined, 'Invalid seat.');
  const changed = seats.slice();
  changed[a] = b;
  changed[slot] = id;
  return changed;
}
export function first(dealer: number, n: number) {
  return (dealer + (n === 2 ? 0 : 3)) % n;
}
export function levelAt(r: Rules, n: number, hand: number) {
  const cap = r.stack * n;
  const steps = r.mode === 'Off' ? 0 : Math.floor((hand - 1) / r.every);
  let { small, big } = r,
    level = 1;
  if (r.mode === 'Fixed') {
    const count = Math.min(
      steps,
      Number((BigInt(cap - big) + BigInt(2 * r.step) - 1n) / BigInt(2 * r.step)),
    );
    level += count;
    small += count * r.step;
    big += 2 * count * r.step;
  } else if (r.mode === 'Multiplier') {
    // Round upwards to whole chips. No fractional chips enter the ledger.
    const up = (v: number) => Number((BigInt(v) * BigInt(r.percent) + 99n) / 100n);
    while (level <= steps && big < cap) {
      small = up(small);
      big = up(big);
      level++;
    }
  }
  return { level, small: Math.min(cap - 1, small), big: Math.min(cap, big) };
}
