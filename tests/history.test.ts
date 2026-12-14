import test from 'node:test';
import { strict as a } from 'node:assert';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { standard, type Action } from '../src/engine/model';
import { engine } from '../src/engine/game';
import { advance, replay, type RecordV1 } from '../src/storage/history';
import { searchKey } from '../src/storage/search';
import { archive } from '../src/storage/archive';
import { tableReport } from '../src/storage/statistics';

const record: RecordV1 = {
  id: 'one',
  name: 'One',
  version: 1,
  setup: {
    rules: { ...standard, mode: 'Fixed', every: 1 },
    dealer: 0,
    seats: [1, 0],
    players: [
      { name: 'A', color: '#abcdef' },
      { name: 'B', color: '#123456' },
    ],
  },
  cursor: 0,
  events: [],
  edited: 0,
};
function open(path: string) {
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  return {
    close: () => db.close(),
    ...archive({
      get: (k) => (db.prepare('SELECT v FROM kv WHERE k=?').get(k)?.v as string) ?? null,
      set: (k, v) => db.prepare('INSERT OR REPLACE INTO kv VALUES (?,?)').run(k, v),
      remove: (k) => db.prepare('DELETE FROM kv WHERE k=?').run(k),
      keys: () =>
        db
          .prepare('SELECT k FROM kv ORDER BY k')
          .all()
          .map((row) => String(row.k)),
    }),
  };
}
test('real SQLite close/reopen, independent saves, cursor and redo across awards and levels', () => {
  const path = join(mkdtempSync(join(tmpdir(), 'feltline-')), 'db');
  let store = open(path);
  store.save(record);
  store.configure({ theme: 'Light' });
  let g = replay(engine, store.load('one'));
  const seen = [g.state];
  const actions: Action[] = [
    { type: 'Seat', id: 0, slot: 0 },
    { type: 'Raise', to: 30 },
    { type: 'Call' },
    ...Array.from({ length: 6 }, () => ({ type: 'Check' }) as const),
    { type: 'Pick', id: 1, pot: 0 },
    { type: 'Rank', id: 1, rank: 4 },
    { type: 'Award' },
    { type: 'Next' },
    { type: 'All-in' },
    { type: 'Fold' },
  ];
  for (const action of actions) {
    g = advance(engine, g, action);
    seen.push(g.state);
    store.save(g.record);
    if (g.record.cursor === 2) store.save({ ...g.record, id: 'two' });
  }
  a.equal(g.state.level, 2);
  for (const i of [...seen.keys()].reverse().concat([...seen.keys()])) {
    store.save(replay(engine, g.record, i).record);
    store.close();
    store = open(path);
    g = replay(engine, store.load('one'));
    a.deepEqual(g.state, seen[i]);
    const report = tableReport(store.load('one'));
    a.deepEqual(report.state, seen[i]);
    a.equal(report.hands, Number(i >= 12) + Number(i >= 15));
    a.deepEqual(
      report.players.map((p) => p.net),
      i < 12 ? [0, 0] : i < 15 ? [-30, 30] : [-50, 50],
    );
    a.deepEqual(replay(engine, store.load('two')).state, seen[2]);
  }
  a.deepEqual(store.list(), ['one', 'two']);
  a.equal(store.settings({ theme: 'Dark' }).theme, 'Light');
  store.remove('two');
  a.deepEqual(store.list(), ['one']);
  store.close();
});
test('branching after undo drops only the redo tail, invalid action leaves state untouched', () => {
  const g = advance(engine, replay(engine, record), { type: 'Fold' });
  const before = JSON.stringify(g);
  a.throws(() => advance(engine, g, { type: 'Check' }));
  const branch = advance(engine, replay(engine, g.record, 0), { type: 'Call' });
  a.deepEqual(branch.record.events, [{ type: 'Call' }]);
  a.equal(JSON.stringify(g), before);
});
test('journal covers active branch only and exports actual balances and returns', async () => {
  const { journal } = await import('../src/storage/journal');
  const { committed } = await import('../src/engine/pots');
  const g = advance(engine, replay(engine, record), { type: 'Fold' });
  a.equal(committed(g.state), 0);
  const report = journal(g.record).text;
  a.match(report, /Returned 5 to B/);
  a.match(report, /B · played 1 · wins 1 · win rate 100% · total bet 5 · received 10 · net \+5/);
  a.match(report, /B · won 10 · net \+5 · stack 1005/);
  a.doesNotMatch(journal({ ...g.record, cursor: 0 }).text, /won/);
});

test('1.0 awards keep their original stacks while replacing an undone award uses hand strength', async () => {
  const { journal } = await import('../src/storage/journal');
  const events: Action[] = [
    { type: 'Call' },
    ...Array.from({ length: 7 }, () => ({ type: 'Check' }) as const),
    { type: 'Pick', pot: 0, id: 0 },
    { type: 'Pick', pot: 0, id: 1 },
    { type: 'Rank', id: 0, rank: 0 },
    { type: 'Rank', id: 1, rank: 5 },
    { type: 'Award' },
  ];
  const past = { ...record, events, cursor: events.length };
  const old = replay(engine, past);
  a.deepEqual(old.state.result?.won, [10, 10]);
  a.deepEqual(
    tableReport(past).players.map((p) => [p.wins, p.shared, p.net, p.bet]),
    [
      [1, 1, 0, 10],
      [1, 1, 0, 10],
    ],
  );
  a.deepEqual(old.state.categories, { 0: 0, 1: 5 });
  a.match(journal(past).text, /Main split/);
  const updated = advance(engine, replay(engine, past, past.cursor - 1), { type: 'Award' });
  a.deepEqual(updated.state.result?.won, [20, 0]);
  a.deepEqual(
    tableReport(updated.record).players.map((p) => [p.wins, p.shared, p.net, p.bet]),
    [
      [1, 0, 10, 10],
      [0, 0, -10, 10],
    ],
  );
  a.deepEqual(replay(engine, updated.record).state, updated.state);
  a.match(journal(updated.record).text, /Main · A \+20/);
});

test('upgrading preferences restores known values and drops retired options', () => {
  const store = open(':memory:');
  store.configure({ theme: 'Light', removedOption: true });
  a.deepEqual(store.settings({ theme: 'Dark', facePlayer: false }), {
    theme: 'Light',
    facePlayer: false,
  });
  store.close();
});

test('statistics exclude unfinished hands, returned bets and abandoned branches', () => {
  const g = advance(engine, replay(engine, record), { type: 'Fold' });
  const settled = tableReport(g.record);
  a.deepEqual(
    settled.players.map((p) => [
      p.played,
      p.wins,
      p.folds,
      p.bet,
      p.received,
      p.best,
      p.net,
      p.rate,
      p.stacks,
    ]),
    [
      [1, 0, 1, 5, 0, 0, -5, '0%', [1000, 995]],
      [1, 1, 0, 5, 10, 5, 5, '100%', [1000, 1005]],
    ],
  );
  const rewind = replay(engine, g.record, 0);
  const replace = advance(engine, rewind, { type: 'Raise', to: 400 });
  for (const branch of [rewind, replace]) {
    const empty = tableReport(branch.record);
    a.equal(empty.hands, 0);
    for (const p of empty.players)
      a.deepEqual([p.played, p.rate, p.bet, p.wins, p.net, p.stacks], [0, '—', 0, 0, 0, [1000]]);
  }
  const changed = advance(engine, replace, { type: 'Fold' });
  a.deepEqual(
    tableReport(changed.record).players.map((p) => [p.wins, p.bet, p.net]),
    [
      [1, 10, 10],
      [0, 10, -10],
    ],
  );
  a.throws(() => tableReport({ ...g.record, cursor: 2 }), /invalid history/);
});

test('one win across multiple pots, and eliminated seats stop accumulating hands', () => {
  const three = {
    ...record,
    setup: {
      ...record.setup,
      rules: standard,
      seats: [0, 1, 2],
      players: [...record.setup.players, { name: 'C', color: '#abcdef' }],
    },
  };
  const actions: Action[] = [
    { type: 'Fold' },
    { type: 'Fold' },
    { type: 'Next' },
    { type: 'All-in' },
    { type: 'All-in' },
    { type: 'Call' },
    { type: 'Reveal' },
    { type: 'Reveal' },
    { type: 'Reveal' },
    { type: 'Reveal' },
  ];
  function settle(main: number, side: number) {
    return [
      ...actions,
      { type: 'Pick', pot: 0, id: main } as const,
      { type: 'Pick', pot: 1, id: side } as const,
      { type: 'Award' } as const,
    ].reduce((game, action) => advance(engine, game, action), replay(engine, three));
  }
  const sweep = tableReport(settle(0, 0).record);
  a.equal(sweep.hands, 2);
  a.equal(sweep.state.result?.pots.length, 2);
  a.deepEqual(
    sweep.players.map((p) => [p.played, p.wins, p.shared, p.received, p.net]),
    [
      [2, 1, 0, 2995, 1995],
      [2, 0, 0, 0, -1000],
      [2, 1, 0, 10, -995],
    ],
  );
  const next = advance(engine, settle(1, 2), { type: 'Next' });
  const finished = advance(engine, next, { type: 'Fold' });
  const report = tableReport(finished.record);
  a.deepEqual(
    report.players.map((p) => p.played),
    [2, 3, 3],
  );
  a.deepEqual(report.players[0].stacks, [1000, 1000, 0]);
  for (const p of report.players) a.equal(p.net, report.state.players[p.id].stack - 1000);
});

test('chart keeps 20 recent hands while statistics keep all hands, even after seat changes', () => {
  let g = replay(engine, { ...record, setup: { ...record.setup, rules: standard } });
  for (let i = 0; i < 24; i++) {
    if (i) g = advance(engine, g, { type: 'Next' });
    g = advance(engine, g, { type: 'Seat', id: 0, slot: i % 2 });
    g = advance(engine, g, { type: 'Fold' });
  }
  const { players, hands } = tableReport(g.record);
  a.equal(hands, 24);
  for (const p of players) {
    a.deepEqual([p.played, p.wins, p.rate, p.net, p.stacks.length], [24, 12, '50%', 0, 21]);
    a.equal(p.stacks.at(-1), 1000);
  }
  a.equal(players[0].stacks[1], 995);
});

test('hand summaries follow the cursor and filter by exact number, winning player or split', async () => {
  const { journal, findHands } = await import('../src/storage/journal');
  const events: Action[] = [
    { type: 'Call' },
    ...Array(7).fill({ type: 'Check' }),
    { type: 'Pick', pot: 0, id: 0 },
    { type: 'Pick', pot: 0, id: 1 },
    { type: 'Award' },
    { type: 'Next' },
    { type: 'Fold' },
    { type: 'Next' },
  ];
  const game = { ...record, events, cursor: events.length };
  const { hands } = journal(game);
  a.deepEqual(
    hands.map((h) => h.hand),
    [3, 2, 1],
  );
  a.deepEqual(
    findHands(hands, 'All', ' a ').map((h) => h.hand),
    [2, 1],
  );
  a.deepEqual(
    findHands(hands, 'All', '#2').map((h) => h.hand),
    [2],
  );
  a.equal(findHands(hands, 'Splits', '')[0].amount, 20);
  a.equal(findHands(hands, 'Showdowns', '').length, 1);
  a.equal(hands[1].amount, 20);
  a.equal(hands[0].result, undefined);
  const prev = journal({ ...game, cursor: events.length - 2 }).hands;
  a.equal(prev[0].hand, 2);
  a.equal(prev[0].result, undefined);
  a.equal(prev[0].actions.length, 0);
});

test('last table hint survives renaming and cannot resume a missing or transferred save', () => {
  const db = open(':memory:');
  try {
    db.save(record);
    db.rememberTable(record.id, false);
    a.equal(db.recent()?.record.name, 'One');
    db.save({ ...record, name: 'Friday' });
    a.equal(db.recent()?.record.name, 'Friday');
    db.save({ ...record, retired: 'B' });
    a.equal(db.recent(), undefined);
    db.remove(record.id);
    a.equal(db.recent(), undefined);
  } finally {
    db.close();
  }
});

test('table and winner searches accept common spellings without accents and punctuation', () => {
  a.equal(searchKey(' Hold’em '), searchKey("Hold'em"));
  a.equal(searchKey(' Hold’em '), searchKey('holdem'));
  a.equal(searchKey('Łukasz   René'), searchKey('lukasz rene'));
  a.equal(searchKey('Five-Card Draw'), searchKey('five card draw'));
});
