import { test } from 'node:test';
import { strict as a } from 'node:assert';
import { best, cards, compare, evaluate, deck } from '../src/engine/cards';
import { start, apply } from '../src/engine/game';
import { standard, ranks } from '../src/engine/model';
import { handExamples } from '../src/components/hand-examples';
import { RoomHost } from '../src/room/host';
import { type RecordV1 } from '../src/storage/history';
import { frames } from '../src/storage/frames';
test('the ten illustrated hands match the standard poker rankings', () => {
  a.equal(handExamples.length, ranks.length);
  handExamples.forEach((example, i) => {
    a.equal(best([], example, 'Five-Card Draw').rank, i, ranks[i][0]);
  });
});
const c = (s: string) => s.split(' ');
const hand = (s: string, h: string) => best(c(s), c(h));
test('exact kickers, wheel, full house with two trips, board ties and duplicate rejection', () => {
  const board = 'Kc Kh 3s 7d 8h';
  a.ok(compare(hand(board, 'As Qc').score, hand(board, 'As Jd').score) > 0);
  a.deepEqual(hand('2d 3h As 4c 9c', '5s 9d').score, [4, 5]);
  a.deepEqual(hand('2c 2d 2s Ad Ah', 'As 8s').score, [6, 14, 2]);
  a.equal(hand('Ts Js Qs Ks As', '3s 2s').rank, 0);
  a.deepEqual(hand('Ts Js Qs Ks As', '3s 2s').five, c('Ts Js Qs Ks As'));
  a.throws(() => hand(board, '3s 2s'));
  a.throws(() => cards(['0d'], 1));
  a.equal(deck('Short Deck').length, 36);
  a.equal(best(c('Ts Js Qs Ks As'), c('3h 2s 5s 6d'), 'Omaha').rank, 4);
  a.equal(best(c('As 6d 7s Kh Th'), c('8c 9d'), 'Short Deck').rank, 5);
  a.equal(best([], c('Ts Js Qs Ks As'), 'Five-Card Draw').rank, 0);
});
const players = ['Max', 'Jim', 'Ken'].map((name) => ({ name, color: '#112233' }));
test('short stack wins main, exact tie in side, all chips conserved', () => {
  const s = start({ players, rules: standard, dealer: 0, seats: [0, 1, 2] });
  s.stage = 4;
  s.actor = -1;
  s.players.forEach((p, i) => {
    p.total = i === 0 ? 300 : 500;
    p.stack = 1000 - p.total;
    p.street = 0;
  });
  const show = evaluate(s, c('Ad Kd 7h 6h 3d'), { 0: c('Ah Ac'), 1: c('As Qc'), 2: c('Kh Ks') });
  a.deepEqual(apply(s, { type: 'Resolve', show }).result?.won, [900, 0, 400]);
  const tie = evaluate(s, c('Ad Kd 7h 6h 3d'), { 0: c('Ah Ac'), 1: c('Ks Qc'), 2: c('Kh Qs') });
  a.deepEqual(apply(s, { type: 'Resolve', show: tie }).result?.won, [900, 200, 200]);
});
test('only own cards are sent. Viewer cannot bet or read winning cards. Settlement replays without losing hands', () => {
  let rec: RecordV1;
  const h = new RoomHost(
    { player: players[0], name: 'Test', rules: standard },
    { save: (r) => (rec = r), load: () => rec },
  );
  h.join('g', players[1]);
  h.watch('tv');
  h.start();
  const b = () => h.snapshot()!.board!;
  a.throws(() => h.play('tv', b().edited, { type: 'Call' }));
  h.play('host', b().edited, { type: 'All-in' });
  h.play('g', b().edited, { type: 'Call' });
  for (let i = 0; i < 4; i++) h.play('host', b().edited, { type: 'Reveal' });
  const rev = b().edited;
  a.throws(() => h.cards('g', rev, { kind: 'board', cards: c('As Ks Js 8h 2c') }));
  h.cards('host', rev, { kind: 'board', cards: c('As Ks Js 8h 2c') });
  const { generation } = h.snapshot()!.entry!;
  h.cards('g', rev, { kind: 'hand', cards: c('7d Qh'), generation });
  a.ok(!JSON.stringify(h.snapshot()).includes('7d'));
  a.throws(() => h.cards('host', rev, { kind: 'hand', cards: c('7d Ts'), generation }));
  h.cards('host', rev, { kind: 'hand', cards: c('Qs Ts'), generation });
  const cmd = { kind: 'settle', generation, review: h.snapshot()!.entry!.review } as const;
  a.throws(() => h.cards('g', rev, cmd));
  h.cards('host', rev, cmd);
  a.ok(!JSON.stringify(h.snapshot('tv')).includes('Qs'));
  a.ok(!JSON.stringify(rec!).includes('7d'));
  a.equal(frames(rec!, 1).at(-1)?.s.result?.won[0], 2000);
  h.play('host', b().edited, b().cursor - 1);
  a.equal(h.snapshot()?.entry, undefined);
});
