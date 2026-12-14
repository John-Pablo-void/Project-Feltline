export type Size = { w: number; h: number };

// Number the long sides in opposite directions, with a single seat at either end.
function bands(n: number) {
  const top = Math.ceil((n - 2) / 2);
  return { top, bottom: n - 2 - top };
}
export function geometry({ w, h }: Size, n: number, turning = false) {
  const width = Math.min(172, Math.floor(w / 4) - 6);
  const height = turning
    ? Math.min(108, Math.floor(h * 0.315))
    : Math.min(84, Math.floor(h * 0.285));
  const { top, bottom } = bands(n);
  const band = (m: number, high: boolean) =>
    Array.from({ length: m }, (_, i) => ({
      x: (w * (i + 0.5)) / m,
      y: high ? height / 2 : h - height / 2,
    }));
  const slots = [
    ...band(top, true),
    { x: w - width / 2, y: h / 2 },
    ...band(bottom, false).reverse(),
    { x: width / 2, y: h / 2 },
  ];
  return { width, height, slots };
}

// Positive angles are clockwise. Point the bottom of the lettering at the reader.
export function seatAngle(seats: number[], actor: number, sides?: number[]) {
  const slot = seats.indexOf(actor);
  if (slot < 0) return 0;
  if (sides) return [180, -90, 0, 90][sides[slot]];
  const { top, bottom } = bands(seats.length);
  if (slot === top) return -90;
  if (slot === seats.length - 1) return 90;
  const upper = slot < top;
  const count = upper ? top : bottom;
  const i = upper ? slot : slot - top - 1;
  return (upper ? 180 : 0) + ((i + 0.5) / count - 0.5) * 100;
}

// Width available before the tilted text block crosses into another seat.
export function labelWidth(angle: number, height: number, linesHeight: number, limit: number) {
  if (angle % 180 === 0) return limit;
  const radians = (angle * Math.PI) / 180;
  const free = height - Math.abs(Math.cos(radians)) * linesHeight;
  return Math.min(limit, Math.floor(free / Math.abs(Math.sin(radians))));
}
