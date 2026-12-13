import test from 'node:test';
import { strict as a } from 'node:assert';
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
