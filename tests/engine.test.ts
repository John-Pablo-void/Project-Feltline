import test from 'node:test';
import { strict as a } from 'node:assert';
import { start, apply, status } from '../src/engine/game';
import {
  standard,
  levelAt,
  suggestedBets,
  validRules,
  type State,
  type Action,
} from '../src/engine/model';
import { conserve, pots, split } from '../src/engine/pots';
import { legal, quote } from '../src/engine/betting';

function setup(n = 4) {
  const seats = Array.from({ length: n }, (_, i) => i);
  return {
    rules: { ...standard, stack: 100 },
    dealer: 0,
    seats,
    players: seats.map((i) => ({ name: 'P' + i, color: '#5588ff' })),
  };
}
function play(
  s: State,
  ...actions: (Action | 'Fold' | 'Call' | 'Check' | 'All-in' | 'Next' | 'Reveal' | 'Award')[]
) {
  for (const act of actions) s = apply(s, typeof act === 'string' ? { type: act } : act);
  return s;
}
const raise = (to: number): Action => ({ type: 'Raise', to });
const pick = (pot: number, id: number): Action => ({ type: 'Pick', pot, id });
function stacks(values: number[]) {
  const s = start(setup(values.length));
  s.players.forEach((p, i) => {
    p.total = p.street = Math.min(values[i], p.street);
    p.stack = values[i] - p.street;
  });
  return conserve(s);
}
test('setup rejects duplicates, bad blinds, fractional chips and missing seats', () => {
  const c = setup();
  for (const rules of [{ stack: 0 }, { open: 5 }, { small: 10 }, { big: 3.5 }, { percent: 100 }])
    a.throws(() => start({ ...c, rules: { ...c.rules, ...rules } }));
  a.throws(() => start({ ...c, seats: [0, 1, 1, 3] }));
  a.throws(() => start({ ...c, players: c.players.map(() => c.players[0]) }));
});
test('seven seats stay independent of blind assignment and turn order', () => {
  let s = start(setup(7));
  s = play(s, { type: 'Seat', id: 1, slot: 2 }, { type: 'Seat', id: 5, slot: 6 });
  a.deepEqual(s.seats, [0, 2, 1, 3, 4, 6, 5]);
  a.deepEqual([s.dealer, s.sb, s.bb], [0, 1, 2]);
  for (const id of [3, 4, 5, 6, 0, 1, 2]) {
    a.equal(s.actor, id);
    s = play(s, id === 2 ? 'Check' : 'Call');
  }
  a.equal(s.stage, 1);
  a.equal(s.actor, 1);
});
test('heads up button acts first then last. End river and rotate', () => {
  let s = start(setup(2));
  a.deepEqual([s.sb, s.bb, s.actor], [0, 1, 0]);
  s = play(s, 'Call', 'Check');
  for (const stage of [1, 2, 3]) {
    a.deepEqual([s.stage, s.actor], [stage, 1]);
    s = play(s, 'Check', 'Check');
  }
  a.equal(s.stage, 4);
  a.throws(() => play(s, 'Award'));
  s = play(s, pick(0, 0), 'Award', 'Next');
  a.deepEqual([s.sb, s.bb, s.actor], [1, 0, 1]);
});
test('raise increment, total vs by, open minimum and illegal moves', () => {
  let s = start({ ...setup(), rules: { ...standard, open: 20 } });
  for (const action of [
    raise(19),
    raise(1001),
    raise(20.1),
    { type: 'Check' },
    { type: 'Bet', to: 40 },
    { type: 'Next' },
  ] as Action[])
    a.throws(() => apply(s, action));
  s = play(s, raise(35), 'Call');
  a.equal(legal(s).min, 60);
  a.deepEqual(
    quote(s, 25, true),
    quote(s, 60, false).valid ? { ...quote(s, 60, false), lower: 25, upper: 965 } : null,
  );
  a.equal(quote(s, 25, true).add, 55);
  a.throws(() => play(s, raise(59)));
  s = play(s, 'Call', 'Call');
  a.equal(legal(s).min, 20);
  a.throws(() => play(s, 'Call'));
  a.throws(() => play(s, { type: 'Bet', to: 19 }));
  s = play(s, { type: 'Bet', to: 40 });
  a.equal(legal(s).min, 80);
});
test('short all-in cannot reopen to prior bettor even if they can afford a raise', () => {
  let s = stacks([25, 175, 100, 100]);
  s = play(s, raise(20), 'All-in', 'Call', 'Call');
  a.equal(s.actor, 3);
  a.equal(legal(s).call, 5);
  a.equal(legal(s).reopened, false);
  a.throws(() => play(s, raise(35)));
  a.throws(() => play(s, 'All-in'));
  a.equal(play(s, 'Call').stage, 1);
});
test('cumulative shorts reopen only for players facing a full increment', () => {
  let s = stacks([25, 140, 30, 205, 100]);
  s = play(s, raise(20), 'Call', 'All-in', 'Call', 'All-in');
  a.equal(s.actor, 3);
  a.equal(legal(s).raise, true);
  a.equal(legal(s).min, 40);
  const r = play(s, raise(55));
  a.equal(legal(r).min, 80);
  s = play(s, 'Call', 'Call');
  a.equal(s.actor, 1);
  a.equal(legal(s).raise, false);
});
test('unacted blind may complete a full raise over a short raise', () => {
  const s = play(stacks([24, 176, 100, 100]), raise(20), 'All-in');
  a.equal(legal(s).min, 34);
  a.equal(legal(play(s, raise(34), 'Call')).reopened, true);
});
test('under-call all-in, uncalled return, runout and elimination', () => {
  let s = play(stacks([80, 120, 100]), 'All-in', 'All-in', 'Call');
  a.equal(s.actor, -1);
  a.deepEqual(s.refund, { id: 1, amount: 20 });
  a.deepEqual(
    pots(s).list.map((p) => p.amount),
    [240, 40],
  );
  s = play(s, 'Reveal', 'Reveal', 'Reveal', 'Reveal');
  a.throws(() => play(s, pick(1, 0)));
  s = play(s, pick(0, 0), pick(1, 2), 'Award');
  a.deepEqual(
    s.players.map((p) => p.stack),
    [240, 20, 40],
  );
  a.deepEqual(s.result?.delta, [160, -100, -60]);
  s = play(s, 'Next');
  a.deepEqual([s.dealer, s.sb, s.bb], [1, 2, 0]);
});
test('three pots, folded chips, split, odd chip and winner eligibility', () => {
  const s = play(
    stacks([20, 60, 130, 130, 160]),
    'All-in',
    'Call',
    'Call',
    'Call',
    'Call',
    'Reveal',
    'Reveal',
    'Reveal',
    'Reveal',
  );
  a.deepEqual(
    pots(s).list.map((p) => p.amount),
    [100, 160, 210],
  );
  const r = play(s, pick(0, 0), pick(1, 1), pick(2, 2), pick(2, 3), 'Award');
  a.deepEqual(r.result?.won, [100, 160, 105, 105, 0]);
  const f = play(start(setup()), 'Call', 'Fold', 'Fold', 'Check');
  a.deepEqual(pots(f).list, [{ amount: 25, eligible: [2, 3] }]);
  a.deepEqual(split(pots(f).list[0], [2, 3], 2, 4), [
    { id: 3, amount: 13 },
    { id: 2, amount: 12 },
  ]);
});
test('eliminated players remain seated. Heads-up switch avoids back-to-back BB', () => {
  const s = play(
    start(setup(3)),
    'All-in',
    'Call',
    'Fold',
    'Reveal',
    'Reveal',
    'Reveal',
    'Reveal',
    pick(0, 0),
    'Award',
    'Next',
  );
  a.equal(status(s, 1), 'Out');
  a.equal(s.bb, 0);
  a.equal(s.sb, 2);
  a.equal(s.actor, 2);
  a.deepEqual(s.seats, [0, 1, 2]);
});
test('fold through auto award, blind increase, frozen dealer, capped schedule', () => {
  const rules = { ...standard, mode: 'Fixed' as const, every: 1, rotate: false };
  const s = play(start({ ...setup(3), rules }), raise(60), 'Fold', 'Fold');
  a.deepEqual(s.refund, { id: 0, amount: 50 });
  a.deepEqual(s.result?.delta, [15, -5, -10]);
  const n = play(s, 'Next');
  a.deepEqual([n.dealer, n.level, n.small, n.big], [0, 2, 10, 20]);
  a.equal(levelAt(rules, 3, 1234567).big, 3000);
  a.equal(levelAt({ ...rules, mode: 'Multiplier', percent: 125 }, 3, 3).big, 17);
});
test('random legal hands terminate and conserve every chip', () => {
  let seed = 54321;
  const rand = (n: number) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  for (let k = 0; k < 200; k++) {
    const c = setup(2 + rand(9));
    let s = start({ ...c, rules: { ...c.rules, every: 2, mode: 'Fixed' } });
    for (let turn = 0; turn < 500; turn++) {
      if (s.result) {
        if (s.players.filter((p) => p.stack).length === 1) break;
        s = play(s, 'Next');
      } else if (s.stage === 4) {
        for (const [i, p] of pots(s).list.entries())
          if (!s.picks[i].length) s = play(s, pick(i, p.eligible[rand(p.eligible.length)]));
        s = play(s, 'Award');
      } else if (s.actor < 0) s = play(s, 'Reveal');
      else {
        const l = legal(s),
          r = rand(10);
        s = play(
          s,
          r < 2
            ? 'Fold'
            : l.raise && r === 2
              ? { type: l.kind, to: l.min }
              : l.all && r < 5
                ? 'All-in'
                : l.call
                  ? 'Call'
                  : 'Check',
        );
      }
      conserve(s);
      a.ok(turn < 499);
    }
  }
});
test('a short blind and a single covering stack owe only the contested amount', () => {
  const s = stacks([4, 3, 293]);
  const n = play(s, 'All-in');
  a.equal(n.actor, -1);
  a.deepEqual(n.refund, { id: 2, amount: 6 });
  a.deepEqual(
    pots(n).list.map((p) => p.amount),
    [9, 2],
  );
});
test('minimum open over a short post-flop all-in and locked out checkers', () => {
  let s = play(stacks([15, 185, 100]), 'Call', 'Call', 'Check', 'Check', 'Check', 'All-in');
  a.equal(legal(s).call, 5);
  a.equal(legal(s).raise, false);
  s = play(s, 'Call', 'Call');
  a.equal(s.stage, 2);
  a.equal(legal(s).min, 10);
});

const rank = (id: number, rank: number): Action => ({ type: 'Rank', id, rank });

test('the 30-chip pot goes to the royal flush ahead of a full house and straight', () => {
  let s = play(start(setup(3)), 'Call', 'Call', 'Check');
  for (let i = 0; i < 9; i++) s = play(s, 'Check');
  s = play(s, pick(0, 0), rank(0, 3), pick(0, 1), rank(1, 5), pick(0, 2), rank(2, 0));
  const result = play(s, 'Award');
  a.deepEqual(result.result?.won, [0, 0, 30]);
  a.deepEqual(result.result?.delta, [-10, -10, 20]);
  a.deepEqual(play(s, rank(2, 6), 'Award').result?.won, [30, 0, 0]);
  a.deepEqual(play(s, rank(2, 3), 'Award').result?.won, [15, 0, 15]);
  a.throws(() => play(s, rank(0, -1), 'Award'), /rank/i);
});

test('ranked players compete independently in each pot and weaker picks get no chips', () => {
  let s = play(
    stacks([80, 120, 100]),
    'All-in',
    'All-in',
    'Call',
    'Reveal',
    'Reveal',
    'Reveal',
    'Reveal',
  );
  s = play(
    s,
    pick(0, 0),
    pick(0, 1),
    pick(0, 2),
    pick(1, 1),
    pick(1, 2),
    rank(0, 1),
    rank(1, 5),
    rank(2, 3),
  );
  a.deepEqual(play(s, 'Award').result?.won, [240, 0, 40]);
  a.deepEqual(play(s, rank(1, 3), 'Award').result?.won, [240, 20, 20]);
});

test('stack suggestions produce legal whole-chip blinds from the minimum to the largest buy-in', () => {
  for (const [stack, small, big] of [
    [2, 1, 2],
    [249, 1, 2],
    [250, 1, 3],
    [1000, 5, 10],
    [5000, 25, 50],
    [1000000, 5000, 10000],
  ]) {
    const bets = suggestedBets(stack);
    a.deepEqual(bets, { small, big, open: big });
    validRules({ ...standard, stack, ...bets });
  }
});
