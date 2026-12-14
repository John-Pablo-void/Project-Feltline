import { checkCommunity } from './play';
import { engine } from '../engine/game';
import { assert } from '../engine/model';
import { type RecordV1, replay } from './history';
// Untrusted portable data. Validate the entire branch, including undone actions.
export function readRecord(text: string) {
  assert(text.length < 8000000, 'Maximum game size is 8 MB.');
  const r = JSON.parse(text, (key, value) => {
    assert(!['__proto__', 'constructor', 'prototype'].includes(key), 'Invalid key.');
    return value;
  }) as RecordV1;
  assert(
    r?.version === 1 &&
      typeof r.name === 'string' &&
      r.name.trim() &&
      r.name.length <= 32 &&
      /^[a-z0-9-]{1,80}$/i.test(r.id) &&
      Number.isSafeInteger(r.edited),
    'Unknown or damaged backup.',
  );
  assert(
    Array.isArray(r.events) &&
      r.events.length <= 100000 &&
      Number.isInteger(r.cursor) &&
      r.cursor >= 0 &&
      r.cursor <= r.events.length,
    'Invalid history.',
  );
  assert(
    typeof r.id === 'string' &&
      (!r.lineage || (typeof r.lineage === 'string' && /^[a-z0-9-]{1,80}$/i.test(r.lineage))) &&
      (!r.retired || typeof r.retired === 'string'),
    'Invalid identity.',
  );
  assert(
    r.clock === undefined ||
      ([r.clock.ms, r.clock.turn].every((v) => Number.isSafeInteger(v) && v >= 0) &&
        Array.isArray(r.clock.banks) &&
        r.clock.banks.length <= 10 &&
        r.clock.banks.every((v) => Number.isSafeInteger(v) && v >= 0 && v <= 3600000)),
    'Invalid clock.',
  );
  assert(
    JSON.stringify(r.setup).length < 12000 &&
      r.events.every((e) => JSON.stringify(e).length < 12000),
    'Oversized entry.',
  );
  replay(engine, r, r.events.length);
  const { state } = replay(engine, r);
  checkCommunity(r, state);
  assert(!r.clock || r.clock.banks.length === state.players.length, 'Clock does not match seats.');
  assert(
    r.roomHost === undefined || (Number.isInteger(r.roomHost) && state.players[r.roomHost]),
    'Invalid host.',
  );
  return r;
}
