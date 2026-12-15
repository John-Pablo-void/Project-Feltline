import { test } from 'node:test';
import { strict as a } from 'node:assert';
import { photoEdge } from '../src/engine/card-photo';
import { rowFrame, scanAdditions } from '../src/engine/card-row';
import { standard } from '../src/engine/model';
import { RoomHost } from '../src/room/host';
import { readRecord } from '../src/storage/backup';
import type { RecordV1 } from '../src/storage/history';

const flop = ['As', 'Ks', 'Js'],
  turn = [...flop, '8h'],
  river = [...turn, '2c'];
test('a later photo checks the saved board in any orientation, appends the new cards once and never edits the draft', () => {
  a.deepEqual(scanAdditions(flop, [], 5), flop);
  a.deepEqual(scanAdditions(turn, flop, 5), ['8h']);
  a.deepEqual(scanAdditions(river, turn, 5), ['2c']);
  a.deepEqual(scanAdditions([...river].reverse(), turn, 5), ['2c']);
  a.deepEqual(scanAdditions(['Js', '8h', 'As', 'Ks'], flop, 4), ['8h']);
  a.deepEqual(scanAdditions(river, flop, 5), ['8h', '2c']);
  a.deepEqual(scanAdditions(['8h'], flop, 5), ['8h']);
  a.deepEqual(scanAdditions(['Qh', 'Ts'], [], 2, undefined, river), ['Qh', 'Ts']);
  a.throws(() => scanAdditions(['As', 'Ts'], [], 2, undefined, river));
  a.throws(() => scanAdditions(['Qs', 'Ts'], ['Jd'], 2, undefined, river));
  a.throws(() => scanAdditions(['Qd', '3d'], [], 2, 'Short Deck', []));
  a.throws(() => scanAdditions(turn, flop, 3));
  a.throws(() => scanAdditions([...flop, 'As'], flop, 5));
  a.throws(() => scanAdditions(['Ah', ...turn.slice(1)], flop, 5), /differ/);
  a.deepEqual(flop, ['As', 'Ks', 'Js']);
});
test('the entire photo fits the pixel budget without assuming sensor orientation', () => {
  for (const n of [1, 2, 3, 4, 5])
    for (const [w, h] of [
      [1920, 1080],
      [4032, 3024],
      [960, 1280],
      [640, 480],
      [4000, 4000],
      [720, 2900],
    ]) {
      const limit = photoEdge(w, h, n, false);
      a.equal(limit, photoEdge(h, w, n, false));
      const scale = Math.min(1, limit / Math.max(w, h));
      a.ok(Math.round(w * scale) * Math.round(h * scale) <= 3000000);
      a.ok(photoEdge(w, h, n, true) <= 660);
    }
  for (const n of [0, 1, 1.5, 6, NaN]) a.throws(() => rowFrame(n));
});
test('missing indices can be filled manually without replacing an earlier street', () => {
  a.deepEqual(scanAdditions(['As', 'Js'], [], 3, undefined, undefined, 3), ['As', 'Js']);
  a.deepEqual(scanAdditions(['7d'], [], 2, undefined, [], 2), ['7d']);
  a.throws(() => scanAdditions(['As', 'Js', '8h'], flop, 4, undefined, undefined, 4), /differ/);
  a.throws(() => scanAdditions(['As', 'As'], [], 3, undefined, undefined, 3));
});
function table(draw = false) {
  let save: RecordV1;
  const store = {
    save: (record: RecordV1) => {
      save = record;
    },
    load: () => save,
  };
  const p = { name: 'Nora', color: '#113355' },
    guest = { name: 'Val', color: '#335511' };
  const h = new RoomHost(
    { player: p, name: 'A', rules: draw ? { ...standard, variant: 'Five-Card Draw' } : standard },
    store,
  );
  h.join('g', guest);
  h.watch('display');
  h.start();
  const b = () => h.snapshot()!.board!;
  const share = (list: string[], peer = 'host', revision = b().edited) =>
    h.cards(peer, revision, { kind: 'street', cards: list });
  const reveal = () => h.play('host', b().edited, { type: 'Reveal' });
  h.play('host', b().edited, { type: 'All-in' });
  h.play('g', b().edited, { type: 'Call' });
  return { h, b, share, reveal, store, guest };
}
test('only the host can save public street cards, even across a pause, undo and reconnect', () => {
  const { h, b, share, reveal, store, guest } = table();
  a.throws(() => share(flop));
  const old = b().edited;
  reveal();
  const cursor = b().cursor,
    revision = b().edited;
  for (const peer of ['g', 'display', 'missing']) a.throws(() => share(flop, peer));
  a.throws(() => share(flop, 'host', old));
  for (const list of [turn, river, ['As', 'As', 'Js'], ['As'], ['As', '0s', 'Js']])
    a.throws(() => share(list));
  share(flop);
  a.equal(b().cursor, cursor);
  a.equal(b().edited, revision);
  a.deepEqual(h.snapshot('display')?.community, flop);
  a.deepEqual(h.snapshot('g')?.community, flop);
  a.equal(h.snapshot()?.entry, undefined);
  const saved = readRecord(JSON.stringify(store.load()));
  const copy = new RoomHost({ saved }, store);
  copy.join('v', guest);
  copy.approve('v');
  copy.start();
  a.deepEqual(copy.snapshot()?.community, flop);
  for (const community of [
    { hand: 2, cards: flop },
    { hand: 1, cards: river },
    { hand: 1, cards: ['Qs', 'Qs', 'Js'] },
    null,
  ])
    a.throws(() => readRecord(JSON.stringify({ ...saved, community })));
  share([]);
  a.equal(h.snapshot('g')?.community, undefined);
  share(flop);
  reveal();
  a.deepEqual(h.snapshot()?.community, flop);
  share(turn);
  reveal();
  share(river);
  h.play('host', b().edited, b().cursor - 1);
  a.deepEqual(h.snapshot('g')?.community, turn);
  h.play('host', b().edited, b().cursor + 1);
  a.deepEqual(h.snapshot()?.community, turn);
  share(river);
  reveal();
  a.throws(() => share(river));
  a.deepEqual(h.snapshot()?.community, river);
  h.cards('host', b().edited, { kind: 'board', cards: river });
  const generation = h.snapshot()!.entry!.generation;
  h.cards('host', b().edited, { kind: 'hand', generation, cards: ['Qs', 'Ts'] });
  h.cards('g', b().edited, { kind: 'hand', generation, cards: ['3c', '4h'] });
  a.ok(!JSON.stringify(h.snapshot('display')).includes('Qs'));
  a.ok(!JSON.stringify(store.load()).includes('3c'));
  h.cards('host', b().edited, { kind: 'settle', generation, review: h.snapshot()!.entry!.review });
  a.equal(h.snapshot()?.community, undefined);
  a.equal(store.load().community, undefined);
  a.deepEqual(b().state.show?.board, river);
});
test('draw never accepts a community board', () => {
  const { share, b } = table(true);
  a.equal(b().state.stage, 1);
  a.throws(() => share(flop));
});
