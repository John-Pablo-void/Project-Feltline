import type { CardImage } from './recognize';

type Point = { x: number; y: number };
export type Quad = [Point, Point, Point, Point];
const cross = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Remove interior points, then peel the smallest triangles from the hull.
// Real cards have rounded corners. Fit the straight parts of the four edges
// and intersect them to recover the corners that would be on a square cut.
function polygon(points: Point[]) {
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  const hull: Point[] = [];
  for (let side = 0; side < 2; side++) {
    const start = hull.length;
    for (const p of points) {
      while (hull.length >= start + 2 && cross(hull.at(-2)!, hull.at(-1)!, p) <= 0) hull.pop();
      hull.push(p);
    }
    hull.pop();
    points.reverse();
  }
  while (hull.length > 4) {
    const n = hull.length;
    let smallest = Infinity,
      at = 0;
    for (let i = 0; i < n; i++) {
      const area = cross(hull[(i + n - 1) % n], hull[i], hull[(i + 1) % n]);
      if (area < smallest) {
        smallest = area;
        at = i;
      }
    }
    hull.splice(at, 1);
  }
  return hull;
}

function fitLine(a: Point, b: Point, boundary: Point[], split: boolean) {
  const size = length(a, b),
    dx = (b.x - a.x) / size,
    dy = (b.y - a.y) / size;
  // The freshly separated boundary can be clipped at a shared corner.
  // Extrapolate from the central half of the undisturbed edge in that case.
  const margin = split ? 0.26 : 0.12;
  const tolerance = split ? 0.16 : 0.055;
  let su = 0,
    sv = 0,
    suu = 0,
    suv = 0,
    n = 0;
  for (const p of boundary) {
    const u = (p.x - a.x) * dx + (p.y - a.y) * dy;
    const v = (p.y - a.y) * dx - (p.x - a.x) * dy;
    if (u < size * margin || u > size * (1 - margin) || Math.abs(v) > size * tolerance + 1)
      continue;
    su += u;
    sv += v;
    suu += u * u;
    suv += u * v;
    n++;
  }
  const variance = suu * n - su * su;
  if (n < 5 || variance < 1) return [a, b];
  const slope = (suv * n - su * sv) / variance;
  return [0, size].map((u) => {
    const v = (sv - su * slope) / n + u * slope;
    return { x: a.x + u * dx - v * dy, y: a.y + u * dy + v * dx };
  });
}

function outline(points: Point[], pixels: number, split: boolean): Quad | undefined {
  const q = polygon(points);
  if (q.length !== 4) return;
  const sides = q.map((p, i) => length(p, q[(i + 1) % 4]));
  const short = Math.min(...sides);
  const area = (cross(q[0], q[1], q[2]) + cross(q[0], q[2], q[3])) / 2;
  if (short < 27 || Math.max(...sides) > short * 3.1 || pixels < area * 0.4 || pixels > area * 1.3)
    return;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      k = (i + 2) % 4;
    if (sides[i] > sides[k] * 2.05 || cross(q[i], q[j], q[k]) < sides[i] * sides[j] * 0.43) return;
  }
  const lines = q.map((p, i) => fitLine(p, q[(i + 1) % 4], points, split));
  const rect = q.map((p, i) => {
    const [a, b] = lines[i],
      [c, d] = lines[(i + 3) % 4];
    const start = cross(c, d, a),
      end = cross(c, d, b);
    const t = start / (start - end);
    const xy = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
    return length(p, xy) < short * (split ? 0.31 : 0.15) ? xy : p;
  }) as Quad;
  return sides[0] + sides[2] <= sides[1] + sides[3] ? rect : turn(rect);
}
export function turn([a, b, c, d]: Quad): Quad {
  return [b, c, d, a];
}

// Two cards can share a corner in the photograph. Fill internal ink holes,
// find the separate centres of the paper, then grow those regions back to
// the visible edges. A narrow bridge no longer turns two cards into one.
function separate(
  light: Uint8Array,
  w: number,
  h: number,
  threshold: number,
  queue: Int32Array,
  erosion: number,
) {
  const edges = new Int16Array(light.length);
  const step = [-1, 1, -w, w];
  let end = 0;
  // Only dark pixels connected to the outside count as background.
  for (let i = 0; i < light.length; i++) {
    if (i < w || i >= light.length - w || i % w === 0 || i % w === w - 1) {
      edges[i] = 1;
      queue[end++] = i;
    }
  }
  for (let j = 0; j < end; j++) {
    for (let k = 0; k < 4; k++) {
      const n = queue[j] + step[k];
      if (edges[n] === 0 && light[n] < threshold) {
        edges[n] = 1;
        queue[end++] = n;
      }
    }
  }
  // Breadth-first distance from the table, in reduced-image pixels.
  for (let j = 0; j < end; j++) {
    const p = queue[j];
    for (let k = 0; k < 4; k++) {
      const n = p + step[k];
      if (edges[n] === 0) {
        edges[n] = edges[p] + 1;
        queue[end++] = n;
      }
    }
  }
  const radius = Math.max(6, edges[queue[end - 1]] * erosion);
  const label = new Int32Array(light.length);
  let group = 0;
  end = 0;
  for (let i = 0; i < light.length; i++) {
    if (edges[i] < radius || label[i]) continue;
    const start = end;
    label[i] = ++group;
    queue[end++] = i;
    for (let j = start; j < end; j++) {
      for (let k = 0; k < 4; k++) {
        const n = queue[j] + step[k];
        if (!label[n] && edges[n] >= radius) {
          label[n] = group;
          queue[end++] = n;
        }
      }
    }
  }
  for (let j = 0; j < end; j++) {
    const p = queue[j];
    for (let k = 0; k < 4; k++) {
      const n = p + step[k];
      if (!label[n] && edges[n] > 1) {
        label[n] = label[p];
        queue[end++] = n;
      }
    }
  }
  return label;
}

// Work at reduced resolution only for finding paper. Preserve the full
// resolution image for the small rank and suit symbols.
export function paper(image: CardImage) {
  const scale = Math.max(1, Math.max(image.width, image.height) / 750);
  const w = Math.floor(image.width / scale),
    h = Math.floor(image.height / scale);
  const light = new Uint8Array(w * h),
    hist = new Int32Array(256);
  const coord = (v: number) => (v + 0.5) * scale - 0.5;
  for (let y = 0; y < h; y++) {
    const offset = Math.round(coord(y)) * image.width;
    for (let x = 0; x < w; x++) {
      const i = 4 * (offset + Math.round(coord(x))),
        d = image.data;
      // Suppress saturated table fabrics, including light blue and green.
      const level = Math.round((Math.min(d[i], d[i + 1], d[i + 2]) * d[i + 3]) / 255);
      light[y * w + x] = level;
      hist[level]++;
    }
  }
  let white = 255;
  for (let n = 0; white > 0; white--) {
    n += hist[white];
    if (n >= light.length * 0.04) break;
  }
  const queue = new Int32Array(w * h),
    seen = new Uint8Array(w * h);
  const left = new Int32Array(h),
    right = new Int32Array(h),
    top = new Int32Array(w),
    bottom = new Int32Array(w);
  function regions(threshold: number, erosion = 0) {
    const labels = erosion ? separate(light, w, h, threshold, queue, erosion) : undefined;
    seen.fill(0);
    const found: { quad: Quad; pixels: number }[] = [];
    for (let i = 0; i < light.length; i++) {
      if (seen[i] || (labels ? !labels[i] : light[i] < threshold)) continue;
      let n = 1;
      queue[0] = i;
      seen[i] = 1;
      for (let pos = 0; pos < n; pos++) {
        const j = queue[pos],
          x = j % w;
        for (let k = 0; k < 4; k++) {
          if ((k === 0 && x === 0) || (k === 1 && x === w - 1)) continue;
          const next = k === 0 ? j - 1 : k === 1 ? j + 1 : k === 2 ? j - w : j + w;
          if (
            next >= 0 &&
            next < light.length &&
            !seen[next] &&
            (labels ? labels[next] === labels[i] : light[next] >= threshold)
          ) {
            queue[n++] = next;
            seen[next] = 1;
          }
        }
      }
      if (n < Math.max(900, light.length * 0.003)) continue;
      left.fill(w);
      right.fill(-1);
      top.fill(h);
      bottom.fill(-1);
      for (let pos = 0; pos < n; pos++) {
        const j = queue[pos],
          x = j % w,
          y = Math.floor(j / w);
        left[y] = Math.min(left[y], x);
        right[y] = Math.max(right[y], x);
        top[x] = Math.min(top[x], y);
        bottom[x] = Math.max(bottom[x], y);
      }
      const boundary: Point[] = [];
      for (let y = 0; y < h; y++)
        if (right[y] >= 0) boundary.push({ x: left[y], y }, { x: right[y], y });
      for (let x = 0; x < w; x++)
        if (bottom[x] >= 0) boundary.push({ x, y: top[x] }, { x, y: bottom[x] });
      const quad = outline(boundary, n, erosion > 0.5);
      if (!quad) continue;
      for (const p of quad) {
        p.x = coord(p.x);
        p.y = coord(p.y);
      }
      found.push({ quad, pixels: n });
    }
    // Court illustrations can contain white patches big enough to resemble
    // extra cards. A patch enclosed by a larger card belongs to its artwork.
    const distinct: Quad[] = [];
    for (const { quad } of found.sort((a, b) => b.pixels - a.pixels)) {
      if (
        !distinct.some((q) =>
          quad.every((p) => q.every((start, i) => cross(start, q[(i + 1) % 4], p) >= 0)),
        )
      )
        distinct.push(quad);
    }
    return distinct;
  }
  return { white, regions };
}

// Project a unit square onto the four edges of the photographed card. Only
// sample the two index regions, even if the original photo is several MP.
export function indexPatch(
  { width: w, height: h, data: src }: CardImage,
  [a, b, c, d]: Quad,
  opposite: boolean,
): CardImage {
  const den = cross(c, b, d);
  const sx = a.x - b.x + c.x - d.x,
    sy = a.y - b.y + c.y - d.y;
  const g = (sx * (d.y - c.y) - sy * (d.x - c.x)) / den;
  const k = (sy * (b.x - c.x) - sx * (b.y - c.y)) / den;
  const xu = b.x - a.x + g * b.x,
    xv = d.x - a.x + k * d.x;
  const yu = b.y - a.y + g * b.y,
    yv = d.y - a.y + k * d.y;
  const width = 124,
    height = 198;
  const data = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j++) {
    const s = (j + 0.5) / 560,
      v = opposite ? 1 - s : s;
    for (let i = 0; i < width; i++) {
      const t = (i + 0.5) / 400,
        u = opposite ? 1 - t : t;
      const z = 1 + u * g + v * k;
      const x = Math.min(w - 1.001, Math.max(0, (xu * u + xv * v + a.x) / z));
      const y = Math.min(h - 1.001, Math.max(0, (yu * u + yv * v + a.y) / z));
      const x0 = Math.floor(x),
        y0 = Math.floor(y),
        fx = x - x0,
        fy = y - y0;
      const from = 4 * (y0 * w + x0),
        to = 4 * (j * width + i);
      for (let c = 0; c < 4; c++) {
        const p = from + c,
          q = p + 4 * w;
        data[to + c] =
          (src[p] * (1 - fx) + src[p + 4] * fx) * (1 - fy) +
          (src[q] * (1 - fx) + src[q + 4] * fx) * fy;
      }
    }
  }
  return { width, height, data };
}
