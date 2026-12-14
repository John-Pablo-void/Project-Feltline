import { test } from 'node:test';
import { strict as a } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { engine } from '../src/engine/game';
import { standard } from '../src/engine/model';
import { RoomHost } from '../src/room/host';
import { hello, createCode, displayCode, parseCode } from '../src/room/protocol';
import { replay, type RecordV1 } from '../src/storage/history';
import { commit } from '../src/storage/play';

const host = { name: 'Lee', color: '#114499' },
  guest = { name: 'Ren', color: '#0088dd' };
const initial = {
  name: 'Friends',
  player: host,
  rules: { ...standard, stack: 2000, small: 10, big: 20, open: 30 },
};
function fixture() {
  let saved: RecordV1;
  const store = {
    load: () => saved,
    save: (record: RecordV1) => {
      saved = record;
    },
  };
  const h = new RoomHost(initial, store);
  return { h, store, board: () => h.snapshot()!.board! };
}

test('codes address private networks only and reject incorrect or replayed frames', () => {
  for (const ip of [
    '192.168.0.4',
    '192.168.255.254',
    '10.0.0.1',
    '10.255.255.254',
    '172.16.0.9',
    '172.31.41.202',
  ]) {
    const code = createCode(ip, randomBytes(24));
    a.deepEqual(parseCode(displayCode(code).toLowerCase()), { address: ip, code });
  }
  a.throws(() => createCode('1.2.3.4', randomBytes(24)));
  a.throws(() => parseCode('ZZZZ ZZZZ ZZZZ'));
  a.throws(() => parseCode('short'));
  const code = createCode('192.168.42.1', randomBytes(24)),
    h = hello(randomBytes(24)),
    g = hello(randomBytes(24));
  const send = h.connect(g.publicKey, code, true),
    recv = g.connect(h.publicKey, code, false);
  const frame = send.seal({ name: 'Zoë' });
  a.deepEqual(recv.read(frame), { name: 'Zoë' });
  a.throws(() => recv.read(frame));
  a.throws(() => h.connect(g.publicKey, code, true).read(frame));
  a.throws(() => hello(randomBytes(24)).connect(h.publicKey, code, false).read(frame));
  a.throws(() =>
    g.connect(h.publicKey, code, false).read((frame[0] === '0' ? '1' : '0') + frame.slice(1)),
  );
});
test('lobby validates roles, membership, seat order and a ten-phone limit', () => {
  const { h, store, board } = fixture();
  a.throws(() => h.start());
  a.throws(() => h.join('a', { ...guest, name: ' lee ' }));
  a.throws(() => h.join('b', { ...guest, color: 'bad' }));
  h.join('g', guest);
  a.throws(() => h.join('g', { ...guest, name: 'Other' }));
  for (let i = 2; i < 10; i++) h.join('p' + i, { ...guest, name: 'Player ' + i });
  a.throws(() => h.join('extra', { ...guest, name: 'Extra' }), /full/);
  a.throws(() => h.remove(0));
  a.equal(h.remove(9), 'p9');
  h.arrange(0, 1);
  h.button(7);
  h.start();
  a.equal(store.load().roomHost, 1);
  a.deepEqual(store.load().setup.players.slice(0, 2), [guest, host]);
  a.deepEqual(board().state.rules, initial.rules);
  a.equal(board().state.actor, 1);
  a.throws(() => h.arrange(0, 1));
  a.throws(() => h.remove(0));
  a.throws(() => h.button(2));
  a.throws(() => h.join('extra', { ...guest, name: 'Extra' }));
});
test('only the acting guest may bet, only the host can move seats, reveal, award, undo or advance', () => {
  const { h, store, board } = fixture();
  h.join('g', guest);
  h.arrange(0, 1);
  h.start();
  const first = board().edited;
  a.throws(() => h.play('host', first, { type: 'Call' }), /turn/);
  a.throws(() => h.play('unknown', first, { type: 'Fold' }), /Join/);
  for (const item of [
    { type: 'Seat', id: 0, slot: 1 },
    { type: 'Pick', id: 0, pot: 0 },
    { type: 'Next' },
    { type: 'Award' },
    { type: 'Reveal' },
    0,
  ] as const)
    a.throws(() => h.play('g', first, item), /host/);
  a.throws(() => h.play('g', first, { type: 'Check' }));
  a.throws(() => h.play('g', first, { type: 'Raise', to: 30 }));
  a.throws(() => h.play('g', first, { type: 'Raise', to: 100.9 }));
  a.equal(store.load().cursor, 0);
  h.play('g', first, { type: 'Raise', to: 100 });
  a.throws(() => h.play('g', first, { type: 'Raise', to: 100 }), /changed/);
  a.throws(() => h.play('g', board().edited, 0), /host/);
  h.play('host', board().edited, 0);
  a.equal(board().undone, 1);
  h.play('host', board().edited, 1);
  a.equal(board().state.actor, 1);
  h.play('host', board().edited, { type: 'Fold' });
  a.deepEqual(board().state.result?.delta, [20, -20]);
  a.throws(() => h.play('g', board().edited, { type: 'Next' }));
  h.play('host', board().edited, { type: 'Next' });
  a.equal(board().state.hand, 2);
});
test('a saved room can move to one phone and back, preserving seat changes and approved identities', () => {
  const { h, store, board } = fixture();
  h.join('g', guest);
  h.start();
  h.play('host', board().edited, { type: 'Seat', id: 0, slot: 1 });
  h.play('host', board().edited, { type: 'Raise', to: 60 });
  h.leave('g');
  a.throws(() => h.play('g', board().edited, { type: 'Call' }));
  const local = commit(store, replay(engine, store.load()), { type: 'Call' });
  a.equal(local.state.stage, 1);
  const resume = new RoomHost({ saved: store.load() }, store);
  a.deepEqual(resume.snapshot()?.seats, [1, 0]);
  a.throws(() => resume.start(), /reconnect/);
  a.throws(() => resume.join('g', host), /already/);
  a.equal(resume.join('new', { ...guest, name: 'ren', color: '#ff9988' }), 'pending');
  a.equal(resume.snapshot('new'), undefined);
  a.throws(() => resume.join('imposter', guest), /reviewing/);
  resume.leave('new');
  a.throws(() => resume.approve('new'));
  resume.join('real', guest);
  resume.approve('real');
  resume.start();
  a.equal(resume.snapshot('real')?.me, 1);
  a.deepEqual(resume.snapshot('real')?.board?.state, local.state);
  a.deepEqual(resume.snapshot()?.players, [host, guest]);
  a.equal(resume.snapshot()?.board?.state.actor, 1);
});
test('a failed host save leaves the remote turn and the previous record intact', () => {
  const { h, store, board } = fixture();
  h.join('g', guest);
  h.start();
  h.play('host', board().edited, { type: 'Call' });
  const before = board();
  store.save = () => {
    throw new Error('disk full');
  };
  a.throws(() => h.play('g', before.edited, { type: 'Check' }), /disk full/);
  a.deepEqual(board(), before);
  a.equal(store.load().cursor, 1);
});

test('host positions survive lobby changes, saves, reconnects and undo', () => {
  const { h, store, board } = fixture();
  h.join('g', guest);
  h.arrange(0, 0, 0);
  h.arrange(1, 1, 2);
  a.deepEqual(h.snapshot('g')!.sides, [0, 2]);
  h.join('x', { ...guest, name: 'Jo' });
  a.deepEqual(h.snapshot()!.sides, [0, 1, 2]);
  a.equal(h.snapshot('g')!.me, 2);
  h.remove(1);
  h.start();
  a.deepEqual(board().state.sides, [0, 2]);
  a.deepEqual(store.load().setup.sides, [0, 2]);
  const change = { type: 'Seat' as const, id: 0, slot: 0, side: 3 };
  a.throws(() => h.play('g', board().edited, change));
  h.play('host', board().edited, change);
  a.deepEqual(h.snapshot('g')!.board!.state.sides, [3, 2]);
  const loaded = new RoomHost({ saved: store.load() }, store);
  a.deepEqual(loaded.snapshot()!.sides, [3, 2]);
  h.play('host', board().edited, 0);
  a.deepEqual(board().state.sides, [0, 2]);
});
