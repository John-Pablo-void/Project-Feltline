import { assert } from '../engine/model';
import type { RecordV1 } from './history';
export interface StoragePort {
  get: (key: string) => string | null;
  set: (key: string, value: string) => void;
  keys: () => string[];
  remove: (key: string) => unknown;
}
const prefix = 'feltline.game.';
export function archive(db: StoragePort) {
  return {
    // Navigation hints are local. A failed hint write must never block a game save.
    rememberTable(id: string, room: boolean) {
      try {
        db.set('feltline.recent', JSON.stringify({ id, room }));
      } catch {
        /* optional shortcut */
      }
    },
    recent() {
      try {
        const value = db.get('feltline.recent');
        if (!value) return;
        const { id, room } = JSON.parse(value);
        const r = this.load(id);
        if (!r.retired) return { record: r, room: room && r.roomHost !== undefined };
      } catch {
        /* Deleted or unreadable tables have no shortcut. */
      }
    },
    exists: (id: string) => db.get(prefix + id) !== null,
    stage: (key: string, r: RecordV1) => db.set('feltline.staged.' + key, JSON.stringify(r)),
    discard: (key: string) => db.remove('feltline.staged.' + key),
    list: () =>
      db
        .keys()
        .filter((k) => k.startsWith(prefix))
        .map((k) => k.slice(prefix.length)),
    load(id: string): RecordV1 {
      const json = db.get(prefix + id);
      assert(json, 'Game unavailable.');
      const r: RecordV1 = JSON.parse(json);
      assert(
        r.version === 1 && r.id === id,
        'Unknown save format. Keep this file for a future version.',
      );
      return r;
    },
    save(r: RecordV1) {
      assert(r.name.trim() && r.name.length <= 32, 'Enter a table name.');
      db.set(prefix + r.id, JSON.stringify(r));
    },
    remove: (id: string) => db.remove(prefix + id),
    recover(id: string) {
      const r = this.load(id);
      assert(r.retired && r.transferPending, 'Only an interrupted transfer can be recovered.');
      this.save({
        ...r,
        retired: undefined,
        transferPending: undefined,
        edited: Math.max(Date.now(), r.edited + 1),
      });
    },
    settings<T extends object>(defaults: T): T {
      const json = db.get('feltline.settings');
      if (!json) return defaults;
      const data = JSON.parse(json);
      assert(data.version === 1, 'Unknown settings format.');
      // Only restore current preferences so retired options cannot affect a new version.
      const current = { ...defaults };
      for (const key in current) {
        if (Object.hasOwn(data.values, key)) current[key] = data.values[key];
      }
      return current;
    },
    configure(values: object) {
      db.set('feltline.settings', JSON.stringify({ version: 1, values }));
    },
  };
}
