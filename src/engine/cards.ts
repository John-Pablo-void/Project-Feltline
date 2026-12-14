import { assert, type State, type Pot } from './model';
import { pots } from './pots';

export const values = '23456789TJQKA',
  suits = 'cdhs';
export type Variant = 'Hold’em' | 'Omaha' | 'Short Deck' | 'Five-Card Draw';
export const variants: Variant[] = ['Hold’em', 'Omaha', 'Short Deck', 'Five-Card Draw'];
export const holeCount = (v?: Variant) => (v === 'Omaha' ? 4 : v === 'Five-Card Draw' ? 5 : 2);
export const communityCount = (v?: Variant) => (v === 'Five-Card Draw' ? 0 : 5);
export const deck = (v?: Variant) =>
  [...suits].flatMap((s) =>
    [...values.slice(v === 'Short Deck' ? 4 : 0)].reverse().map((r) => r + s),
  );
export function cards(input: unknown, count: number, v?: Variant): asserts input is string[] {
  const allowed = deck(v);
  assert(
    Array.isArray(input) && input.length === count && input.every((c) => allowed.includes(c)),
    'Check the cards and count.',
  );
  assert(new Set(input).size === input.length, 'Duplicate card. Check your physical cards.');
}
function choose(list: string[], n: number): string[][] {
  if (!n) return [[]];
  if (list.length === n) return [list];
  if (list.length < n) return [];
  return [...choose(list.slice(1), n - 1).map((a) => [list[0], ...a]), ...choose(list.slice(1), n)];
}
export function compare(a: number[], b: number[]) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}
function score(five: string[], short: boolean) {
  const nums = five.map((c) => values.indexOf(c[0]) + 2).sort((a, b) => b - a);
  const flush = five.every((c) => c[1] === five[0][1]);
  const groups = [...new Set(nums)]
    .map((n) => ({ n, k: nums.filter((x) => x === n).length }))
    .sort((a, b) => b.k - a.k || b.n - a.n);
  const tie = groups.map((g) => g.n);
  const wheel = nums.join() === (short ? '14,9,8,7,6' : '14,5,4,3,2');
  const high = groups.length === 5 && nums[0] - nums[4] === 4 ? nums[0] : wheel ? nums[1] : 0;
  const a = groups[0].k,
    b = groups[1].k;
  const rank =
    flush && high
      ? high === 14
        ? 0
        : 1
      : a === 4
        ? 2
        : a === 3 && b === 2
          ? 3
          : flush
            ? 4
            : high
              ? 5
              : a === 3
                ? 6
                : a === 2
                  ? b === 2
                    ? 7
                    : 8
                  : 9;
  const order = short && [3, 4].includes(rank) ? 7 - rank : rank;
  return { rank, five, score: [9 - order, ...(high ? [high] : tie)] };
}
export function best(board: string[], hand: string[], v?: Variant) {
  cards(board, communityCount(v), v);
  cards(hand, holeCount(v), v);
  cards([...board, ...hand], board.length + hand.length, v);
  const candidates =
    v === 'Omaha'
      ? choose(hand, 2).flatMap((h) => choose(board, 3).map((b) => [...b, ...h]))
      : choose([...board, ...hand], 5);
  return candidates
    .map((c) => score(c, v === 'Short Deck'))
    .reduce((a, b) => (compare(a.score, b.score) >= 0 ? a : b));
}
export type Exposed = { id: number; five: string[]; rank: number };
export type Show = { board: string[]; winners: Exposed[][] };
export function evaluate(s: State, board: string[], hands: Record<number, string[]>): Show {
  const { list } = pots(s);
  const ids = [...new Set(list.flatMap((p) => p.eligible))];
  const v = s.rules.variant;
  cards(
    [...board, ...ids.flatMap((i) => hands[i])],
    communityCount(v) + ids.length * holeCount(v),
    v,
  );
  const scores = new Map(ids.map((id) => [id, best(board, hands[id], v)]));
  function resolve(pot: Pot) {
    const top = pot.eligible
      .map((i) => scores.get(i)!)
      .reduce((a, b) => (compare(a.score, b.score) >= 0 ? a : b));
    return pot.eligible.flatMap((id) => {
      const h = scores.get(id)!;
      return compare(h.score, top.score) === 0 ? [{ id, rank: h.rank, five: h.five }] : [];
    });
  }
  return { board, winners: list.map(resolve) };
}
// Replay validates public evidence without storing anyone's mucked cards.
export function checkShow(s: State, show: Show) {
  const v = s.rules.variant;
  cards(show.board, communityCount(v), v);
  const { list } = pots(s);
  assert(s.stage === 4 && list.length === show.winners.length, 'Invalid showdown.');
  const seen = new Map<string, number>(),
    byPlayer = new Map<number, string>();
  return show.winners.map((pot, i) => {
    let previous: number[] | undefined;
    return pot.map(({ id, rank, five }) => {
      cards(five, 5, v);
      const hand = score(five, v === 'Short Deck');
      assert(
        Number.isInteger(id) &&
          list[i].eligible.includes(id) &&
          hand.rank === rank &&
          (!previous || compare(hand.score, previous) === 0),
        'Invalid winning hand.',
      );
      previous = hand.score;
      const privatePart = five.filter((c) => !show.board.includes(c));
      assert(
        v === 'Omaha' ? privatePart.length === 2 : privatePart.length <= holeCount(v),
        'Invalid card selection.',
      );
      for (const card of privatePart) {
        assert(!seen.has(card) || seen.get(card) === id, 'Duplicate winning card.');
        seen.set(card, id);
      }
      assert(!byPlayer.has(id) || byPlayer.get(id) === five.join(), 'Inconsistent winners.');
      byPlayer.set(id, five.join());
      return id;
    });
  });
}
