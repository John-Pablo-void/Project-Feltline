import {
  type Action,
  type State,
  type Setup,
  type Player,
  swap,
  placeSide,
  addSide,
  clockwise,
  validate,
  assert,
  ranks,
  levelAt,
} from './model';
import { alive, canAct, pots, allocation, conserve } from './pots';
import { drawing, isDraw, schedule } from './schedule';
import { checkShow } from './cards';
import { bet, commit } from './betting';

function next(s: State, after: number, match: (p: Player) => boolean) {
  const n = s.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (after + k) % n;
    if (match(s.players[i])) return i;
  }
  return -1;
}
function deal(s: State, elapsed = 0) {
  const live = s.players.filter((p) => p.stack > 0 && !p.away).length;
  assert(
    live >= 2,
    s.players.filter((p) => p.stack).length >= 2
      ? 'Return at least two players in Seats.'
      : 'The table has a champion.',
  );
  for (const p of s.players) {
    delete p.draw;
    Object.assign(p, {
      out: !p.stack || !!p.away,
      street: 0,
      total: 0,
      fold: false,
      actedAt: null,
    });
  }
  if (s.hand > 0) {
    // When moving into heads-up, avoid giving the surviving BB two big blinds.
    if (s.rules.rotate && live === 2) s.dealer = next(s, next(s, s.bb, alive), alive);
    else if (s.rules.rotate || s.players[s.dealer].out) s.dealer = next(s, s.dealer, alive);
  }
  s.hand++;
  if (s.rules.tournament) {
    assert(Number.isSafeInteger(elapsed) && elapsed >= 0, 'Invalid tournament clock.');
    const l = schedule(s.rules.tournament.levels, elapsed);
    assert(!l.break, 'Scheduled break. Resume after the countdown.');
    Object.assign(s, {
      small: l.current.small,
      big: l.current.big,
      level: l.level,
      ante: l.current.ante,
    });
    for (const p of s.players)
      if (!p.out && s.ante) {
        const chips = Math.min(p.stack, s.ante);
        p.stack -= chips;
        p.total = chips;
      }
  } else Object.assign(s, levelAt(s.rules, s.players.length, s.hand));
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
  delete s.show;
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
    ...(c.sides && { sides: [...c.sides] }),
    dealer: c.dealer,
    players: c.players.map((p) => ({
      name: p.name,
      color: p.color,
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
    // The unmatched part may include the ante if every other stack is very short.
    p.street = Math.max(0, p.street - excess.amount);
    p.stack += excess.amount;
    s.refund = excess;
    s.highest = Math.max(...s.players.map((q) => q.street));
  }
  if (live.length === 1) {
    const winner = s.players.indexOf(live[0]);
    s.picks = pots(s).list.map(() => [winner]);
    award(s, true);
  } else if (actors.length >= 2 || isDraw(s)) reveal(s);
  // With no further betting, Reveal advances the physical board one street at a time.
}
function reveal(s: State) {
  s.stage = isDraw(s) && s.stage === 2 ? 4 : s.stage + 1;
  s.highest = 0;
  s.increment = Math.max(s.rules.open, s.big);
  for (const p of s.players) {
    p.street = 0;
    p.actedAt = null;
  }
  if (drawing(s)) {
    s.actor = next(s, s.dealer, alive);
    return;
  }
  if (isDraw(s) && s.stage === 2 && s.players.filter(canAct).length < 2) s.stage = 4;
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
  if (a.type === 'Seat') {
    if (a.side === undefined) s.seats = swap(s.seats, a.id, a.slot);
    else {
      assert(s.seats[a.slot] === a.id, 'Invalid seat.');
      s.sides = placeSide(s.players.length, s.sides, a.slot, a.side);
    }
  } else if (a.type === 'Next') {
    assert(s.result, 'Complete the current hand first.');
    deal(s, a.elapsed);
  } else if (a.type === 'Break' || a.type === 'Buy' || a.type === 'Register') {
    assert(s.result, 'Manage seats between hands.');
    const t = s.rules.tournament;
    if (a.type === 'Register') {
      assert(
        t &&
          Number.isSafeInteger(a.elapsed) &&
          a.elapsed >= 0 &&
          schedule(t.levels, a.elapsed).level <= t.late,
        'Registration is closed.',
      );
      const id = s.players.length;
      s.players.push({
        name: a.player.name.trim(),
        color: a.player.color,
        stack: s.rules.stack,
        street: 0,
        total: 0,
        out: true,
        fold: false,
        actedAt: null,
      });
      s.seats = [...s.seats, id];
      if (s.sides) {
        const layout = clockwise(s.seats, addSide(s.sides));
        s.seats = layout.items;
        s.sides = layout.sides;
      }
      validate(s);
      s.result = { ...s.result, won: [...s.result.won, 0], delta: [...s.result.delta, 0] };
    } else {
      const p = s.players[a.id];
      assert(p && Number.isInteger(a.id), 'Invalid seat.');
      if (a.type === 'Break') {
        assert(p.stack > 0 && typeof a.away === 'boolean', 'Choose a live stack.');
        p.away = a.away;
      } else {
        assert(
          t &&
            ((a.kind === 'rebuy' && p.stack === 0) ||
              (a.kind === 'addon' && p.stack > 0 && !p.addon)) &&
            t[a.kind] > 0,
          'Purchase unavailable.',
        );
        if (a.kind === 'addon') p.addon = true;
        s.extra = (s.extra ?? 0) + t[a.kind];
        p.stack += t[a.kind];
      }
    }
  } else {
    assert(!s.result, 'Hand already awarded.');
    switch (a.type) {
      case 'Draw': {
        assert(
          drawing(s) && s.actor >= 0 && Number.isInteger(a.count) && a.count >= 0 && a.count <= 5,
          'Exchange zero to five cards.',
        );
        s.players[s.actor].draw = a.count;
        s.actor = next(s, s.actor, (p) => alive(p) && p.draw === undefined);
        if (s.actor < 0) reveal(s);
        break;
      }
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
      case 'Resolve':
        s.picks = checkShow(s, a.show);
        s.show = a.show;
        s.categories = {};
        award(s);
        for (const h of a.show.winners.flat()) s.categories[h.id] = h.rank;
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
  if (p.away && p.stack) return 'Sitting out';
  if (p.out && p.stack) return 'Joining';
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
