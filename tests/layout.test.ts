import test from 'node:test';
import { strict as a } from 'node:assert';
import { apply, start } from '../src/engine/game';
import { sideNames, standard, sidesOf } from '../src/engine/model';
import { geometry, seatAngle } from '../src/components/table-layout';

test('lettering faces physical seats, including swaps and no active player', () => {
  const seats = [1, 3, 0, 2];
  a.deepEqual(
    seats.map((id) => seatAngle(seats, id)),
    [180, -90, 0, 90],
  );
  a.equal(seatAngle(seats, -1), 0);
  a.equal(seatAngle([0, 1], 0), -90);
  a.equal(seatAngle([1, 0], 0), 90);
});

test('each seat faces outward, with diagonal angles on the long sides', () => {
  for (let n = 2; n <= 10; n++) {
    const seats = Array.from({ length: n }, (_, i) => i);
    const angles = seats.map((id) => seatAngle(seats, id));
    a.equal(new Set(angles).size, n);
    a.equal(
      angles.some((v) => v % 90 !== 0),
      n > 4,
    );
    const { slots } = geometry({ w: 800, h: 280 }, n, true);
    for (const [i, point] of slots.entries()) {
      const theta = (angles[i] * Math.PI) / 180;
      a.equal(Math.sign(Math.round(-100 * Math.sin(theta))) || 0, Math.sign(point.x - 400));
      a.equal(Math.sign(Math.round(100 * Math.cos(theta))) || 0, Math.sign(point.y - 140));
    }
  }
});

test('every side can be occupied by any player without changing the action', () => {
  for (const n of [2, 3]) {
    const players = Array.from({ length: n }, (_, i) => ({ name: 'P' + i, color: '#ff0000' }));
    const setup = { players, seats: players.map((_, i) => i), dealer: 0, rules: standard };
    const initial = start(setup);
    const visited = new Set<string>();
    const pending = [initial];
    while (pending.length) {
      const state = pending.pop()!;
      const sides = sidesOf(n, state.sides)!;
      const key = players.map((_, id) => sides[state.seats.indexOf(id)]).join();
      if (visited.has(key)) continue;
      visited.add(key);
      a.equal(state.actor, initial.actor);
      a.deepEqual(state.players, initial.players);
      a.equal(state.dealer, initial.dealer);
      for (const [slot, id] of state.seats.entries()) {
        a.equal(seatAngle(state.seats, id, state.sides), [180, -90, 0, 90][sides[slot]]);
        for (const target of sideNames.keys()) {
          const occupied = sides.indexOf(target);
          if (occupied === slot) continue;
          const next = apply(
            state,
            occupied < 0
              ? { type: 'Seat', id, slot, side: target }
              : { type: 'Seat', id, slot: occupied },
          );
          a.equal(sidesOf(n, next.sides)![next.seats.indexOf(id)], target);
          pending.push(next);
        }
      }
    }
    a.equal(visited.size, n === 2 ? 12 : 24);
    a.equal(initial.sides, undefined);
    a.throws(() => start({ ...setup, sides: Array(n).fill(2) }));
    for (const side of [3, -1, 4, 0.5])
      a.throws(() => apply(initial, { type: 'Seat', id: 0, slot: 0, side }));
    a.throws(() => apply(initial, { type: 'Seat', id: 1, slot: 0, side: 2 }));
  }
});
