import { desktopTransport, viewer } from '../scripts/display';
import { once } from 'node:events';
import { test } from 'node:test';
import { strict as a } from 'node:assert';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { Room } from '../src/room/room';
import type { Transport, Packet } from '../src/room/protocol';
import { standard } from '../src/engine/model';
import type { RecordV1 } from '../src/storage/history';

test(
  'Android TCP transport carries encrypted joins, moves, heartbeat, undo and reconnect',
  { timeout: 25000 },
  async () => {
    const classes = mkdtempSync(join(tmpdir(), 'feltline-lan-'));
    execFileSync('javac', [
      '-d',
      classes,
      'modules/feltline-lan/android/src/main/java/feltline/lan/Lan.java',
      'tests/lan/LanBridge.java',
    ]);
    const jvm = spawn('java', ['-cp', classes, 'LanBridge'], {
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    const callbacks = new Map<string, (event: Packet) => void>();
    const ready = new Map<string, () => void>();
    const saves = new Map<string, RecordV1>();
    const frames: string[] = [];
    const rooms: Room[] = [];
    createInterface({ input: jvm.stdout }).on('line', (line) => {
      const [id, kind, peer, data] = line.split(' ');
      if (kind === 'ready') ready.get(id)!();
      else callbacks.get(id)?.({ kind: kind as Packet['kind'], peer, data });
    });
    const create = (id: string) => {
      const write = (text: string) => {
        jvm.stdin.write(id + ' ' + text + '\n');
      };
      const transport: Transport = {
        random: () => randomBytes(24),
        start(target, receive) {
          callbacks.set(id, receive);
          return new Promise((resolve) => {
            ready.set(id, () => resolve('192.168.10.8'));
            write(target ? 'dial' : 'host');
          });
        },
        send(peer, data) {
          frames.push(data);
          write('write ' + peer + ' ' + data);
        },
        drop(peer) {
          write('drop ' + peer);
        },
        stop() {
          write('stop');
        },
      };
      const room = new Room(transport, {
        load: (key) => saves.get(key)!,
        save: (r) => {
          a.equal(id, 'host');
          saves.set(r.id, r);
        },
      });
      rooms.push(room);
      return room;
    };
    const host = create('host'),
      g = create('g'),
      q = create('q');
    const kai = { name: 'Kai', color: '#55aabb' };
    const until = async (check: () => boolean) => {
      for (let i = 0; i < 200; i++) {
        if (check()) return;
        await delay(15);
      }
      a.fail(
        'Expected room state was not received. ' +
          rooms.map((r) => r.view().status + ' ' + r.view().error),
      );
    };
    const board = (r: Room) => r.view().snapshot?.board;
    try {
      await host.start({
        name: 'Friday',
        rules: standard,
        player: { name: 'Maya', color: '#ffbb55' },
      });
      const code = host.view().code;
      const wrong = create('wrong');
      await wrong.start({
        join: code.slice(0, -1) + (code.endsWith('1') ? '2' : '1'),
        player: kai,
      });
      await until(() => wrong.view().closed);
      a.equal(host.view().snapshot!.players.length, 1);
      await g.start({ join: code, player: kai });
      await until(() => !!g.view().snapshot);
      await q.start({ join: code, player: { name: 'Łukasz', color: '#aabbcc' } });
      await until(() => g.view().snapshot?.players.length === 3);
      host.manage((h) => {
        h.arrange(0, 1);
        h.arrange(2, 2, 2);
        h.start();
      });
      await until(() => !!board(q) && !!board(g));
      a.equal(host.view().snapshot?.me, 1);
      a.equal(g.view().snapshot?.me, 0);
      a.equal(q.view().snapshot?.players[2].name, 'Łukasz');
      a.deepEqual(board(q)?.state.sides, [0, 1, 2]);
      a.throws(() => q.act({ type: 'Call' }, board(q)!.edited), /Wait for your turn/);
      g.act({ type: 'Call' }, board(g)!.edited);
      await until(() => board(host)?.state.actor === 1);
      host.act({ type: 'Call' }, board(host)!.edited);
      await until(() => board(q)?.state.actor === 2);
      q.act({ type: 'Check' }, board(q)!.edited);
      await until(() => board(g)?.state.stage === 1);
      host.act(2, board(host)!.edited);
      await until(() => board(q)?.undone === 1);
      a.deepEqual(board(q), board(g));
      q.stop();
      await until(() => host.view().snapshot?.connected[2] === false);
      const rejoin = create('return');
      await rejoin.start({ join: code, player: { name: 'Łukasz', color: '#111111' } });
      await until(() => host.view().requests.length === 1);
      a.equal(rejoin.view().snapshot, undefined);
      host.decide(host.view().requests[0].peer, true);
      await until(() => board(rejoin)?.undone === 1);
      const wire = desktopTransport();
      const tv = new Room(
        { ...wire, start: (_, fn) => wire.start('127.0.0.1', fn) },
        {
          load() {
            throw Error();
          },
          save() {
            throw Error();
          },
        },
      );
      rooms.push(tv);
      await tv.start({ join: host.view().display!, watch: true, player: kai });
      await until(() => !!tv.view().snapshot?.spectator);
      const { server, path } = viewer(tv);
      try {
        await once(server, 'listening');
        const addr = server.address();
        a.ok(addr && typeof addr !== 'string' && addr.address === '127.0.0.1');
        const root = 'http://127.0.0.1:' + addr.port;
        const body = await (await fetch(root + path)).text();
        a.match(body, /top:89%"><strong>Łukasz/);
        a.match(body, /LIVE DISPLAY/);
        a.ok(
          !body.includes(code) && !body.includes('button') && !body.includes(host.view().display!),
        );
        a.equal((await fetch(root + '/')).status, 404);
        a.equal((await fetch(root + path, { method: 'POST' })).status, 404);
      } finally {
        server.close();
        tv.stop();
      }
      const before = frames.length;
      await delay(3350);
      a.ok(frames.length >= before + 4);
      rejoin.act({ type: 'Check' }, board(rejoin)!.edited);
      await until(() => board(g)?.state.stage === 1);
      a.equal(saves.size, 1);
      a.equal(saves.get(board(host)!.id)!.cursor, 3);
      a.ok(frames.every((line) => /^(FL2)?[0-9a-f]+$/.test(line)));
      host.stop();
      await until(() => g.view().closed && rejoin.view().closed);
    } finally {
      for (const r of rooms) r.stop();
      jvm.stdin.end();
    }
  },
);
