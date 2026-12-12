import {
  type Action,
  type State,
  type Setup,
  type Player,
  swap,
  validate,
  assert,
  ranks,
  levelAt,
} from './model';
import { alive, canAct, pots, allocation, conserve } from './pots';
import { bet, commit } from './betting';

function next(s: State, after: number, match: (p: Player) => boolean) {
  const n = s.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (after + k) % n;
    if (match(s.players[i])) return i;
  }
  return -1;
}
function deal(s: State) {
  const live = s.players.filter((p) => p.stack > 0).length;
  assert(live >= 2, 'The table has a champion.');
  for (const p of s.players)
    Object.assign(p, { out: !p.stack, street: 0, total: 0, fold: false, actedAt: null });
  if (s.hand > 0) {
    // When moving into heads-up, avoid giving the surviving BB two big blinds.
    if (s.rules.rotate && live === 2) s.dealer = next(s, next(s, s.bb, alive), alive);
    else if (s.rules.rotate || s.players[s.dealer].out) s.dealer = next(s, s.dealer, alive);
  }
  s.hand++;
  Object.assign(s, levelAt(s.rules, s.players.length, s.hand));
  s.sb = live === 2 ? s.dealer : next(s, s.dealer, alive);
  s.bb = next(s, s.sb, alive);
  for (const [id, amount] of [
    [s.sb, s.small],
    [s.bb, s.big],
  ])
    commit(s.players[id], Math.min(amount, s.players[id].stack));
  s.stage = 0;
  s.increment = s.big;
  s.highest = s.big;
  s.result = null;
  s.refund = null;
  s.categories = {};
  s.picks = [];
  advance(s, s.bb);
}
export function start(c: Setup): State {
  validate(c);
  const s: State = {
    rules: { ...c.rules },
    seats: [...c.seats],
    dealer: c.dealer,
    players: c.players.map((p) => ({
      ...p,
      stack: c.rules.stack,
      street: 0,
      total: 0,
      fold: false,
      out: false,
      actedAt: null,
    })),
    hand: 0,
    level: 0,
    stage: 0,
    highest: 0,
    increment: 0,
    small: 0,
    big: 0,
    sb: 0,
    bb: 0,
    actor: -1,
    picks: [],
    categories: {},
    result: null,
    refund: null,
  };
  deal(s);
  return conserve(s);
}
function award(s: State, uncontested = false) {
  const payments = allocation(s);
  const won = s.players.map(() => 0);
  for (const pot of payments) for (const pay of pot) won[pay.id] += pay.amount;
  const delta = s.players.map((p, i) => won[i] - p.total);
  s.players.forEach((p, i) => {
    p.stack += won[i];
  });
  s.result = { pots: payments, won, delta, uncontested };
}
function advance(s: State, after: number) {
  const live = s.players.filter(alive);
  const actors = live.filter(canAct);
  // A short BB still sets the bring-in unless there is no other live stack.
  if (actors.length <= 1) s.highest = Math.max(...live.map((p) => p.street));
  s.actor =
    live.length === 1
      ? -1
      : next(
          s,
          after,
          (p) => canAct(p) && (p.street < s.highest || (actors.length > 1 && p.actedAt === null)),
        );
  if (s.actor >= 0) return;
  const { excess } = pots(s);
  if (excess) {
    const p = s.players[excess.id];
    p.total -= excess.amount;
    p.street -= excess.amount;
    p.stack += excess.amount;
    s.refund = excess;
    s.highest = Math.max(...s.players.map((q) => q.street));
  }
  if (live.length === 1) {
    const winner = s.players.indexOf(live[0]);
    s.picks = pots(s).list.map(() => [winner]);
    award(s, true);
  } else if (actors.length >= 2) reveal(s);
  // With no further betting, Reveal advances the physical board one street at a time.
}
function reveal(s: State) {
  s.stage++;
  s.highest = 0;
  s.increment = Math.max(s.rules.open, s.big);
  for (const p of s.players) {
    p.street = 0;
    p.actedAt = null;
  }
  if (s.stage === 4) {
    s.picks = pots(s).list.map((p) => (p.eligible.length === 1 ? [p.eligible[0]] : []));
  } else if (s.players.filter(canAct).length >= 2) s.actor = next(s, s.dealer, canAct);
}
export function apply(old: State, a: Action): State {
  const s = {
    ...old,
    players: old.players.map((p) => ({ ...p })),
    picks: old.picks.map((p) => [...p]),
    categories: { ...old.categories },
  };
  if (a.type === 'Seat') s.seats = swap(s.seats, a.id, a.slot);
  else if (a.type === 'Next') {
    assert(s.result, 'Complete the current hand first.');
    deal(s);
  } else {
    assert(!s.result, 'Hand already awarded.');
    switch (a.type) {
      case 'Reveal':
        assert(s.actor === -1 && s.stage < 4, 'Finish betting first.');
        reveal(s);
        break;
      case 'Pick': {
        assert(s.stage === 4 && pots(s).list[a.pot]?.eligible.includes(a.id), 'Ineligible winner.');
        const ids = s.picks[a.pot];
        s.picks[a.pot] = ids.includes(a.id) ? ids.filter((i) => i !== a.id) : [...ids, a.id];
        if (!s.picks.some((v) => v.includes(a.id))) delete s.categories[a.id];
        break;
      }
      case 'Rank':
        assert(
          s.picks.some((v) => v.includes(a.id)) &&
            Number.isInteger(a.rank) &&
            a.rank >= -1 &&
            a.rank < ranks.length,
          'Select a winner and a valid category.',
        );
        if (a.rank < 0) delete s.categories[a.id];
        else s.categories[a.id] = a.rank;
        break;
      case 'Award':
        assert(s.stage === 4, 'Showdown required.');
        award(s);
        break;
      default:
        bet(s, a);
        advance(s, s.actor);
    }
  }
  return conserve(s);
}
export function status(s: State, i: number) {
  const p = s.players[i];
  return p.out || (s.result && !p.stack)
    ? 'Out'
    : p.fold
      ? 'Folded'
      : s.result
        ? s.result.won[i]
          ? 'Winner'
          : 'Finished'
        : p.stack === 0
          ? 'All-in'
          : i === s.actor
            ? 'To act'
            : 'In hand';
}
export const engine = { start, apply };
