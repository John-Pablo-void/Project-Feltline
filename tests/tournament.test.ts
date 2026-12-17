import { test } from 'node:test';
import { strict as a } from 'node:assert';
import { apply, start, engine } from '../src/engine/game';
import { standard, type Rules, type Action } from '../src/engine/model';
import { schedule, tick, initialClock } from '../src/engine/schedule';
import { legal, quote } from '../src/engine/betting';
import { conserve } from '../src/engine/pots';
import { type RecordV1, replay } from '../src/storage/history';
import { readRecord } from '../src/storage/backup';
import { tableReport } from '../src/storage/statistics';
import { profiles, lifetime, honors } from '../src/storage/profiles';
const members = ['Rose', 'Fred', 'Mark'].map((name) => ({ name, color: '#112233' }));
const setup = (rules: Rules = standard) => ({
  players: members.slice(0, 2),
  seats: [0, 1],
  dealer: 0,
  rules,
});
const tour = {
  late: 1,
  rebuy: 500,
  addon: 200,
  levels: [
    { small: 5, big: 10, minutes: 1, ante: 2, rest: 1 },
    { small: 10, big: 20, minutes: 2, ante: 5, rest: 0 },
  ],
};
const rules = { ...standard, tournament: tour, turnSeconds: 5, bank: 20 };
function log(events: Action[], options: Rules = standard): RecordV1 {
  return {
    name: 'Friday',
    setup: setup(options),
    version: 1,
    id: 'test',
    edited: 5,
    events,
    cursor: events.length,
  };
}
test('schedule never interrupts a hand, scheduled break, ante, rebuy, add-on, registration, sit out and restore', () => {
  a.equal(schedule(tour.levels, 59999).break, false);
  a.equal(schedule(tour.levels, 60000).break, true);
  a.equal(schedule(tour.levels, 120000).level, 2);
  const s = start(setup(rules));
  a.deepEqual(
    s.players.map((p) => [p.total, p.street]),
    [
      [7, 5],
      [12, 10],
    ],
  );
  const clock = tick(initialClock(s), 8500, s, true);
  a.deepEqual(clock.banks, [16500, 20000]);
  a.equal(clock.turn, 0);
  const events: Action[] = [
    { type: 'Fold' },
    { type: 'Register', player: members[2], elapsed: 500 },
    { type: 'Buy', kind: 'addon', id: 0 },
    { type: 'Break', id: 1, away: true },
  ];
  const end = replay(engine, log(events, rules)).state;
  a.throws(() => apply(end, { type: 'Next', elapsed: 60000 }), /break/);
  a.throws(() => apply(end, { type: 'Buy', kind: 'addon', id: 0 }));
  a.throws(
    () => apply(end, { type: 'Register', player: { ...members[2], name: 'X' }, elapsed: 120000 }),
    /closed/,
  );
  const saved = log(
    [
      ...events,
      { type: 'Next', elapsed: 125000 },
      { type: 'Fold' },
      { type: 'Break', id: 1, away: false },
      { type: 'Next', elapsed: 136000 },
    ],
    rules,
  );
  const r = tableReport(readRecord(JSON.stringify(saved)));
  a.equal(r.state.level, 2);
  a.equal(r.state.players[1].out, false);
  a.equal(r.players[1].played, 1);
  a.equal(r.players[2].played, 1);
  a.equal(
    r.state.players.reduce((n, p) => p.stack + p.total + n, 0),
    3200,
  );
  const all = log(
    [
      { type: 'All-in' },
      { type: 'Call' },
      ...Array(4).fill({ type: 'Reveal' }),
      { type: 'Pick', id: 0, pot: 0 },
      { type: 'Award' },
    ],
    rules,
  );
  const win = tableReport(all);
  a.equal(win.players[1].place, 2);
  a.equal(win.players[0].place, 1);
  const bought = apply(win.state, { type: 'Buy', kind: 'rebuy', id: 1 });
  a.equal(bought.players[1].stack, 500);
  conserve(apply(bought, { type: 'Next', elapsed: 300000 }));
});
test('a short all-in ante only contests matched chips', () => {
  const s = apply(start(setup(rules)), { type: 'Fold' });
  s.players[0].stack = 1;
  s.players[1].stack = 1999;
  const next = apply(s, { type: 'Next', elapsed: 500 });
  a.equal(next.actor, -1);
  a.deepEqual(
    next.players.map((p) => [p.total, p.street]),
    [
      [1, 0],
      [1, 0],
    ],
  );
  a.equal(next.players[1].stack, 1998);
});
test('Omaha pot limit and draw order including all-in players', () => {
  let s = start(setup({ ...standard, variant: 'Omaha' }));
  a.equal(legal(s).max, 30);
  a.equal(quote(s, 30, false).remaining, 970);
  a.equal(legal(s).all, false);
  a.throws(() => apply(s, { type: 'Raise', to: 31 }));
  a.throws(() => apply(s, { type: 'All-in' }));
  a.equal(legal(apply(s, { type: 'Raise', to: 30 })).max, 90);
  for (const shove of [true, false]) {
    s = start(setup({ ...standard, variant: 'Five-Card Draw' }));
    s = apply(s, { type: shove ? 'All-in' : 'Call' });
    s = apply(s, { type: shove ? 'Call' : 'Check' });
    a.equal(s.stage, 1);
    a.equal(s.actor, 1);
    a.throws(() => apply(s, { type: 'Check' }));
    a.throws(() => apply(s, { type: 'Draw', count: 6 }));
    s = apply(s, { type: 'Draw', count: 0 });
    s = apply(s, { type: 'Draw', count: 3 });
    if (!shove) {
      a.equal(s.stage, 2);
      s = apply(s, { type: 'Check' });
      s = apply(s, { type: 'Check' });
    }
    a.equal(s.stage, 4);
    a.equal(s.actor, -1);
  }
});
test('advanced stats and profile snapshots use completed active branch only, including rebased blind values', () => {
  const r = log(
    [
      { type: 'Raise', to: 30 },
      { type: 'Fold' },
      { type: 'Next' },
      { type: 'Call' },
      { type: 'Check' },
      { type: 'Bet', to: 20 },
      { type: 'Fold' },
    ],
    { ...standard, mode: 'Fixed', every: 1 },
  );
  const report = tableReport(r),
    [p, q] = report.players;
  a.equal(p.vpip, 1);
  a.equal(p.pfr, 1);
  a.equal(p.streak, 2);
  a.equal(p.bb, 2);
  a.equal(p.positions.BB.net, 20);
  a.equal(q.calls, 1);
  a.equal(q.worst, -20);
  a.ok(honors(report).length);
  const map = new Map<string, string>();
  const db = profiles({
    keys: () => [...map.keys()],
    get: (k) => map.get(k) ?? null,
    set: (k, v) => map.set(k, v),
    remove: (k) => map.delete(k),
  });
  db.put({ ...p, id: 'a', avatar: '♠' });
  db.bind('r', 0, 'a');
  const entry = { source: 'r', table: 'Friday', player: p, at: 1, tournament: true };
  db.remember('r', 0, entry);
  db.remember('r', 0, entry);
  a.equal(lifetime(db.history('a')).wins, 2);
  db.remember('r', 0, { ...entry, player: tableReport({ ...r, cursor: 2 }).players[0] });
  a.equal(lifetime(db.history('a')).wins, 1);
  // Undoing a late registration can reuse a seat. The new player's result
  // must not be written to a profile attached to the original player.
  db.bind('second', 0, 'a', p.name);
  a.equal(db.linked('second', 0, p.name), 'a');
  a.equal(db.linked('second', 0, q.name), null);
  db.remember('second', 0, { ...entry, player: q });
  a.equal(db.history('a').length, 1);
  a.throws(() =>
    readRecord(JSON.stringify({ ...r, cursor: 1, events: [...r.events, { type: 'Check' }] })),
  );
});

test('standings count unsettled bets, shared leads and purchases separately from net', async () => {
  const { standings, scorecard } = await import('../src/storage/profiles');
  const live = tableReport(log([{ type: 'Raise', to: 30 }], rules));
  a.equal(standings(live).title, 'All players tied');
  a.deepEqual(
    standings(live).order.map((p) => p.chips),
    [1000, 1000],
  );
  const withChips = tableReport(
    log([{ type: 'Fold' }, { type: 'Buy', id: 0, kind: 'addon' }], rules),
  );
  a.equal(standings(withChips).title, 'Rose');
  a.equal(standings(withChips).order[0].net, -7);
  const text = scorecard(withChips, false);
  a.match(text, /Chip leader.*Rose.*1193 chips/);
  a.ok(text.indexOf('Rose') < text.indexOf('Fred'));
  a.doesNotMatch(text, /Biggest Pot/);
});

test('registration after a bust moves the exit down and a rebuy cancels that exit', () => {
  const events: Action[] = [
    { type: 'All-in' },
    { type: 'Call' },
    ...Array(4).fill({ type: 'Reveal' }),
    { type: 'Pick', id: 1, pot: 0 },
    { type: 'Award' },
  ];
  const places = () => tableReport(log(events, rules)).players.map((p) => p.place);
  a.deepEqual(places(), [2, 1]);
  events.push({ type: 'Register', player: members[2], elapsed: 1000 });
  a.deepEqual(places(), [3, 0, 0]);
  events.push({ type: 'Buy', id: 0, kind: 'rebuy' });
  a.deepEqual(places(), [0, 0, 0]);
});

test('late entries fill empty sides, keeping the old seats through backup and replay', () => {
  const saved = log(
    [
      { type: 'Seat', id: 1, slot: 1, side: 3 },
      { type: 'Fold' },
      { type: 'Register', player: members[2], elapsed: 500 },
      { type: 'Register', player: { ...members[2], name: 'Sam' }, elapsed: 700 },
    ],
    rules,
  );
  saved.setup.sides = [0, 2];
  const restored = readRecord(JSON.stringify(saved));
  a.deepEqual(replay(engine, restored, 1).state.sides, [0, 3]);
  const three = replay(engine, restored, 3).state;
  a.deepEqual(three.sides, [0, 1, 3]);
  a.deepEqual(three.seats, [0, 2, 1]);
  const four = replay(engine, restored).state;
  a.equal(four.sides, undefined);
  a.deepEqual(four.seats, [0, 2, 3, 1]);
  a.deepEqual(
    four.players.map((p) => p.name),
    ['Rose', 'Fred', 'Mark', 'Sam'],
  );
  saved.cursor = 0;
  saved.events[0] = { type: 'Seat', id: 1, slot: 1, side: 0 };
  a.throws(() => readRecord(JSON.stringify(saved)));
});
