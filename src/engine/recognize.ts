import templates from './templates.json';
import { values } from './cards';
import { assert } from './model';

export type CardImage = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };
const retry = 'Keep one complete rank above its suit in the frame. Try again or enter manually.';
const unsure = 'Unclear card. Hold steady, avoid glare and try again.';
const refs = Object.entries(templates).map(([key, samples]) => ({
  key,
  masks: samples.map((s) => Uint8Array.from(s.split('').map(Number))),
}));

// Estimate the paper near each mark. A single global threshold loses the red
// suit in a shadow or mistakes a dark table edge for part of the rank.
function inkMask({ width: w, height: h, data }: CardImage) {
  const size = Math.max(4, Math.round(Math.min(w, h) / 11));
  const cols = Math.ceil(w / size),
    rows = Math.ceil(h / size);
  const light = new Uint8Array(cols * rows);
  const ink = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = i * 4;
      const level = (data[j] * 3 + data[j + 1] * 6 + data[j + 2]) / 10;
      ink[i] = 255 - ((255 - level) * data[j + 3]) / 255;
      const k = Math.floor(y / size) * cols + Math.floor(x / size);
      if (ink[i] > light[k]) light[k] = ink[i];
    }
  for (let ty = 0; ty < rows; ty++)
    for (let tx = 0; tx < cols; tx++) {
      let paper = 0;
      for (let y = Math.max(0, ty - 1); y <= Math.min(rows - 1, ty + 1); y++)
        for (let x = Math.max(0, tx - 1); x <= Math.min(cols - 1, tx + 1); x++)
          paper = Math.max(paper, light[y * cols + x]);
      const cutoff = paper - Math.max(36, paper * 0.34);
      for (let y = ty * size; y < Math.min(h, (ty + 1) * size); y++)
        for (let x = tx * size; x < Math.min(w, (tx + 1) * size); x++) {
          const i = y * w + x;
          ink[i] = ink[i] < cutoff ? 1 : 0;
        }
    }
  return ink;
}

type Mark = { left: number; right: number; top: number; bottom: number; points: Int32Array };
// Flood fill instead of treating every row of dark pixels as a letter. Keep
// narrow spade tips, discard isolated dust and never match a clipped symbol.
function components(mask: Uint8Array, w: number, h: number, minInk = Math.max(14, w * h * 0.001)) {
  const queue = new Int32Array(mask.length);
  const marks: Mark[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] !== 1) continue;
    let left = w,
      right = 0,
      top = h,
      bottom = 0,
      n = 1;
    queue[0] = i;
    mask[i] = 2;
    for (let pos = 0; pos < n; pos++) {
      const index = queue[pos],
        x = index % w,
        y = Math.floor(index / w);
      left = Math.min(x, left);
      right = Math.max(x, right);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (let r = Math.max(0, y - 1); r <= Math.min(h - 1, y + 1); r++)
        for (let c = Math.max(0, x - 1); c <= Math.min(w - 1, x + 1); c++) {
          const next = r * w + c;
          if (mask[next] === 1) {
            mask[next] = 2;
            queue[n++] = next;
          }
        }
    }
    if (
      left === 0 ||
      top === 0 ||
      right === w - 1 ||
      bottom === h - 1 ||
      n < minInk ||
      bottom - top < 6
    ) {
      for (let pos = 0; pos < n; pos++) mask[queue[pos]] = 0;
      continue;
    }
    marks.push({ left, right, top, bottom, points: queue.slice(0, n) });
  }
  return marks.sort((a, b) => a.top - b.top);
}

function join(a: Mark, b: Mark): Mark {
  const points = new Int32Array(a.points.length + b.points.length);
  points.set(a.points);
  points.set(b.points, a.points.length);
  return {
    points,
    left: Math.min(a.left, b.left),
    right: Math.max(a.right, b.right),
    top: Math.min(a.top, b.top),
    bottom: Math.max(a.bottom, b.bottom),
  };
}

function redFraction(m: Mark, data: CardImage['data']) {
  let red = 0;
  for (let i = 0; i < m.points.length; i++) {
    const j = m.points[i] * 4;
    if (data[j] > data[j + 1] * 1.3 + 14 && data[j] > data[j + 2] * 1.15 + 8) red++;
  }
  return red / m.points.length;
}

// Rotate only the sample grid, leaving the camera pixels untouched. Average
// four subpixels per cell so JPEG edges do not flip entire template cells.
function sample(m: Mark, w: number, h: number, mask: Uint8Array, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let i = 0; i < m.points.length; i++) {
    const pixel = m.points[i],
      x = pixel % w,
      y = Math.floor(pixel / w);
    const u = x * c + y * s,
      v = y * c - x * s;
    minX = Math.min(minX, u);
    minY = Math.min(minY, v);
    maxX = Math.max(maxX, u);
    maxY = Math.max(maxY, v);
  }
  const dx = (maxX - minX + 1) / 14,
    dy = (maxY - minY + 1) / 18;
  const cells = new Float32Array(252);
  for (let j = 0; j < 36; j++)
    for (let i = 0; i < 28; i++) {
      const u = minX - 0.5 + ((i + 0.5) * dx) / 2,
        v = minY - 0.5 + ((j + 0.5) * dy) / 2;
      const x = Math.round(u * c - v * s),
        y = Math.round(u * s + v * c);
      if (x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x])
        cells[(j >> 1) * 14 + (i >> 1)] += 0.25;
    }
  return cells;
}

function readPair(
  image: CardImage,
  mask: Uint8Array,
  rank: Mark,
  suit: Mark,
  mode: 'upright' | 'loose' | 'fan' = 'upright',
) {
  const free = mode !== 'upright';
  const { width: w, height: h, data } = image;
  const dx = (rank.left + rank.right - suit.left - suit.right) / 2;
  const dy = (suit.top + suit.bottom - rank.top - rank.bottom) / 2;
  const angle = Math.atan2(dx, dy);
  const span = (m: Mark) =>
    free ? Math.max(m.right - m.left, m.bottom - m.top) + 1 : m.bottom - m.top + 1;
  const rh = span(rank),
    sh = span(suit);
  const gap = Math.hypot(dx, dy);
  assert(
    (free
      ? gap > 0.3 * (rh + sh) && gap < 2 * (rh + sh)
      : Math.abs(angle) < 0.49 && dy > 0 && dy < 2 * (rh + sh)) &&
      rh >= 0.55 * sh &&
      rh <= 3 * sh,
    retry,
  );
  const red = redFraction(suit, data);
  assert(Math.abs(red - redFraction(rank, data)) < 0.45, unsure);
  function match(mark: Mark, choices: string) {
    const choicesByScore = refs
      .filter((v) => choices.includes(v.key))
      .map((ref) => ({ ...ref, score: Infinity }));
    const angles = [angle, angle - 0.07, angle + 0.07];
    // On a rotated card a wide serif or an off-centre J moves the centre
    // of the bounding box away from the true rank/suit axis.
    if (mode === 'fan') angles.push(angle - 0.15, angle + 0.15);
    else if (Math.abs(angle) < 0.2) angles.push(0);
    for (const a of angles) {
      const cells = sample(mark, w, h, mask, a);
      for (const ref of choicesByScore)
        for (const template of ref.masks) {
          let diff = 0;
          for (let i = 0; i < cells.length; i++) {
            const d = cells[i] - template[i];
            diff += d * d;
          }
          // A spade widens continuously from its tip. A club has a round
          // top lobe. Compare their ink widths above the shared stem
          // so a small lateral shift from camera resampling is harmless.
          if (ref.key === 'c' || ref.key === 's') {
            for (let y = 0; y < 7; y++) {
              let widthDiff = 0;
              for (let i = y * 14; i < (y + 1) * 14; i++) widthDiff += cells[i] - template[i];
              diff += (mode === 'fan' ? 0.18 : 0.5) * widthDiff * widthDiff;
            }
          }
          // At low resolution a broken spade stem can resemble a diamond.
          // Require a close template fit before accepting a black red-suit mark.
          if (choices === 'cshd' && 'hd'.includes(ref.key)) diff += diff < 20 ? 6 : 36;
          ref.score = Math.min(ref.score, diff);
        }
    }
    const [best, other] = choicesByScore.sort((a, b) => a.score - b.score);
    const margin = other.score - best.score;
    if (mode !== 'fan') assert(best.score < 58 && margin >= 4, unsure);
    return { key: best.key, cost: best.score, margin };
  }
  const r = match(rank, values);
  // A monochrome deck can have black diamonds and hearts.
  const s = match(suit, red > 0.45 ? 'hd' : mode === 'fan' ? 'cshd' : 'cs');
  return { card: r.key + s.key, angle, gap, r, s };
}

function readCorner(image: CardImage) {
  const { width: w, height: h } = image;
  const mask = inkMask(image);
  const marks = components(mask, w, h);
  assert(marks.length >= 2 && marks.length <= 4, retry);
  // A thin club or spade stem can be disconnected in a low-resolution scan.
  let suit = marks.pop()!;
  const head = marks.at(-1)!;
  if (
    marks.length >= 2 &&
    suit.bottom - suit.top < (head.bottom - head.top) * 0.34 &&
    suit.top - head.bottom < (head.bottom - head.top) * 0.13 &&
    suit.left >= head.left &&
    suit.right <= head.right
  ) {
    suit = join(marks.pop()!, suit);
  }
  assert(marks.length <= 2, retry);
  if (marks.length === 2) {
    const [a, b] = marks;
    assert(b.top - a.top < (a.bottom - a.top) * 0.65 && b.bottom > a.top, retry);
  }
  const rank = marks.length === 2 ? join(marks[0], marks[1]) : marks[0];
  const result = readPair(image, mask, rank, suit).card;
  assert(marks.length === 1 || result[0] === 'T', unsure);
  return result;
}

// For a close-up the card edges may be outside the photo. The line from
// the rank to the suit still gives the orientation of both symbols.
export function readLooseCorner(image: CardImage) {
  try {
    return recognize(image, 'corner');
  } catch {
    const { width: w, height: h, data } = image;
    assert(w >= 30 && h >= 30 && w * h <= 1000000 && data.length === 4 * w * h, retry);
    const mask = inkMask(image);
    const marks = components(mask, w, h);
    assert(marks.length === 2 || marks.length === 3, retry);
    const possible = new Set<string>();
    for (const suit of marks) {
      const parts = marks.filter((m) => m !== suit);
      const rank = parts.length === 2 ? join(parts[0], parts[1]) : parts[0];
      try {
        const card = readPair(image, mask, rank, suit, 'loose').card;
        if (parts.length === 1 || card[0] === 'T') possible.add(card);
      } catch {
        // The opposite orientation is still a candidate.
      }
    }
    assert(possible.size === 1, unsure);
    return [...possible][0];
  }
}

export type ScanMode = 'corner' | 'whole';
export const frame = {
  corner: { scale: 0.7, aspect: 0.66, width: 200 },
  whole: { scale: 0.87, aspect: 0.71, width: 420 },
};

// Extract one index at a time. The bottom-right one is upside down, so
// reading from the last pixel backwards turns it upright without a full copy.
function cornerOf(image: CardImage, opposite: boolean) {
  const width = Math.round(image.width * 0.32),
    height = Math.round(image.height * 0.37);
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = y * image.width + x;
      const source = 4 * (opposite ? image.width * image.height - p - 1 : p);
      const dest = 4 * (y * width + x);
      for (let i = 0; i < 4; i++) data[dest + i] = image.data[source + i];
    }
  return { width, height, data };
}

export function recognize(image: CardImage, mode: ScanMode = 'corner') {
  const { width: w, height: h, data } = image;
  assert(
    Number.isInteger(w) &&
      Number.isInteger(h) &&
      w >= 30 &&
      h >= 50 &&
      w * h <= 1000000 &&
      data.length === w * h * 4,
    retry,
  );
  if (mode === 'corner') return readCorner(image);
  assert(
    w >= 180 && h >= 240 && w / h > 0.5 && w / h < 0.91,
    'Choose a portrait photo of one whole card.',
  );
  const align = 'Fit both opposite corners in the frame or switch to Corner.';
  let top, bottom;
  try {
    top = readCorner(cornerOf(image, false));
    bottom = readCorner(cornerOf(image, true));
  } catch {
    throw Error(align);
  }
  assert(top === bottom, 'The two corners disagree. Check the card or try Corner.');
  return top;
}

// A fan can have a single paper outline. Search for nearby rank/suit marks,
// fitting each possible index in its own coordinate system. Never attempt to
// reconstruct a covered symbol. Cap the work on textured or cluttered frames.
export function indexCandidates(image: CardImage) {
  const { width: w, height: h } = image;
  const mask = inkMask(image);
  const span = (m: Mark) => Math.max(m.right - m.left, m.bottom - m.top) + 1;
  const x = (m: Mark) => (m.left + m.right) / 2;
  const y = (m: Mark) => (m.top + m.bottom) / 2;
  const dist = (a: Mark, b: Mark) => Math.hypot(x(a) - x(b), y(a) - y(b));
  const size = Math.min(w, h);
  const marks = components(mask, w, h, Math.max(14, w * h * 0.000025)).filter(
    (m) => span(m) > size * 0.012 && span(m) < size * 0.24 && m.points.length > span(m) ** 2 * 0.08,
  );
  const candidates: {
    card: string;
    x: number;
    y: number;
    angle: number;
    gap: number;
    features: number[];
  }[] = [];
  if (marks.length > 100) return candidates;
  let budget = 180;
  function consider(rank: Mark, suit: Mark, ten: boolean) {
    const rh = span(rank),
      sh = span(suit);
    const scale = dist(rank, suit) / rh;
    if (scale < 0.66 || scale > 1.85 || sh > rh * 1.35 || sh < rh * 0.38) return;
    if (--budget < 0) return;
    try {
      const { r, s, card, angle, gap } = readPair(image, mask, rank, suit, 'fan');
      if (ten && r.key !== 'T') return;
      candidates.push({
        card,
        angle,
        gap,
        x: x(rank),
        y: y(rank),
        features: [
          r.cost,
          s.cost,
          Math.min(40, r.margin),
          Math.min(40, s.margin),
          Math.abs(scale - 1.13),
          Math.abs(sh / rh - 0.81),
          rank.points.length / (rh * rh),
          suit.points.length / (sh * sh),
        ],
      });
    } catch {
      // Different ink colours or incompatible marks.
    }
  }
  for (const a of marks) {
    for (const b of marks) {
      if (a === b) continue;
      if (budget <= 0) return [];
      consider(a, b, false);
      // A printed 10 is often two separate strokes side by side. The
      // rank-to-suit direction must be perpendicular to the line of digits.
      const d = dist(a, b);
      if (
        x(a) > x(b) ||
        (x(a) === x(b) && y(a) >= y(b)) ||
        d > span(a) * 0.95 ||
        d < span(a) * 0.22 ||
        span(b) / span(a) < 0.6 ||
        span(b) / span(a) > 1.65
      )
        continue;
      const both = join(a, b);
      for (const suit of marks) {
        if (suit === a || suit === b) continue;
        const dot = (x(a) - x(b)) * (x(suit) - x(both)) + (y(a) - y(b)) * (y(suit) - y(both));
        if (Math.abs(dot) < 0.34 * d * dist(suit, both)) consider(both, suit, true);
      }
    }
  }
  return candidates;
}
