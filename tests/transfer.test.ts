import { test } from 'node:test';
import { strict as a } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { Room } from '../src/room/room';
import { type Packet, type Transport } from '../src/room/protocol';
import { standard } from '../src/engine/model';
import { archive } from '../src/storage/archive';
import { RoomHost } from '../src/room/host';
import { setTimeout as delay } from 'node:timers/promises';
const make = () => {
  const values = new Map<string, string>();
  return archive({
    keys: () => [...values.keys()],
    get: (k) => values.get(k) ?? null,
    set: (k, v) => values.set(k, v),
    remove: (k) => values.delete(k),
  });
};
for (const interrupted of [false, true])
  test(
    interrupted
      ? 'only an unacknowledged transfer allows explicit recovery'
      : 'transfer matches codes, cancels cleanly, preserves save and retires only after staging',
    async () => {
      const source = make(),
        target = make(),
        tv = make();
      const listen = new Map<string, (p: Packet) => void>();
      function phone(id: string, db: ReturnType<typeof make>) {
        const net: Transport = {
          random: () => randomBytes(24),
          async start(addr, fn) {
            listen.set(id, fn);
            if (addr) {
              fn({ kind: 'open', data: '', peer: 'server' });
              listen.get('h')!({ peer: id, kind: 'open', data: '' });
            }
            return '192.168.10.8';
          },
          send(peer, data) {
            queueMicrotask(() =>
              listen.get(peer === 'server' ? 'h' : peer)?.({
                kind: 'message',
                data,
                peer: id === 'h' ? 'server' : id,
              }),
            );
          },
          stop() {
            listen.delete(id);
            if (id !== 'h') listen.get('h')?.({ kind: 'close', peer: id, data: '' });
          },
          drop() {},
        };
        return new Room(net, db);
      }
      const player = { name: 'N', color: '#112233' },
        host = phone('h', source),
        guest = phone('g', target),
        view = phone('v', tv),
        back = phone('b', target);
      try {
        await host.start({ name: 'Friday', rules: standard, player: { ...player, name: 'Host' } });
        const code = host.view().code;
        await guest.start({ join: code, player });
        await delay(15);
        await view.start({ join: host.view().display!, watch: true, player });
        await delay(15);
        host.manage((h) => h.start());
        await delay(15);
        a.equal(view.view().snapshot?.spectator, true);
        a.equal(view.view().snapshot?.personal, undefined);
        const token = guest.recovery;
        guest.stop();
        await back.start({ join: code, player, token });
        await delay(15);
        a.ok(back.view().snapshot?.board);
        host.act({ type: 'Fold' }, host.view().snapshot!.board!.edited);
        await delay(15);
        host.offer(1);
        await delay(15);
        a.equal(host.view().transfer?.check, back.view().transfer?.check);
        a.equal(view.view().transfer, undefined);
        back.transfer.cancel();
        await delay(15);
        a.equal(host.transfer.busy, false);
        a.equal(target.list().length, 0);
        host.dismiss();
        back.dismiss();
        host.offer(1);
        await delay(15);
        target.stage = () => {
          throw Error('Storage full');
        };
        back.transfer.accept();
        await delay(12);
        a.equal(host.view().transfer?.step, 'confirm');
        host.confirmTransfer();
        await delay(20);
        a.equal(host.transfer.busy, false);
        a.equal(source.load(source.list()[0]).retired, undefined);
        target.stage = () => {};
        if (interrupted)
          target.save = () => {
            throw Error('Storage failed during activation');
          };
        host.dismiss();
        back.dismiss();
        host.offer(1);
        await delay(15);
        back.transfer.accept();
        await delay(15);
        a.ok(!target.list().length);
        host.confirmTransfer();
        await delay(320);
        if (!interrupted) a.equal(back.view().migrated, true);
        a.equal(tv.list().length, 0);
        const old = source.load(source.list()[0]);
        a.equal(old.retired, 'N');
        a.throws(() => new RoomHost({ saved: old }, source));
        if (interrupted) {
          a.equal(target.list().length, 0);
          a.equal(old.transferPending, true);
          source.recover(old.id);
          a.ok(new RoomHost({ saved: source.load(old.id) }, source));
          a.throws(() => source.recover(old.id));
          return;
        }
        a.equal(old.transferPending, undefined);
        a.throws(() => source.recover(old.id));
        const r = target.load(target.list()[0]);
        a.equal(r.roomHost, 1);
        a.deepEqual(old.events, r.events);
        a.ok(new RoomHost({ saved: r }, target));
      } finally {
        for (const r of [host, guest, view, back]) r.stop();
      }
    },
  );
