import { indexPatch, paper, turn, type Quad } from './card-geometry';
import { readFan } from './card-fan';
import { readRow } from './card-row';
import { assert } from './model';
import { recognize, type CardImage } from './recognize';

// A square bounding box preserves the entire frame on either sensor axis.
export function photoEdge(width: number, height: number, count: number, corner: boolean) {
  const maxPixels = corner ? 320000 : count === 1 ? 1350000 : 2800000;
  return Math.floor(
    Math.min(
      corner ? 660 : 2100,
      Math.sqrt((maxPixels * Math.max(width, height)) / Math.min(width, height)),
    ),
  );
}

export type Reading = { cards: (string | null)[]; single: number[] };

function readIndex(patch: CardImage) {
  // A large index may reach further into the card. Smaller ones can sit next
  // to a face illustration or an additional pip inside the same patch.
  for (const [width, height] of [
    [patch.width, patch.height],
    [86, 152],
    [72, 122],
  ]) {
    let image = patch;
    if (width !== patch.width) {
      const data = new Uint8Array(width * height * 4);
      for (let y = 0; y < height; y++) {
        const p = y * patch.width * 4;
        data.set(patch.data.subarray(p, p + width * 4), y * width * 4);
      }
      image = { data, width, height };
    }
    try {
      return recognize(image, 'corner');
    } catch {
      /* try a tighter index */
    }
  }
}

function inspect(image: CardImage, quad: Quad) {
  for (const outline of [quad, turn(quad)]) {
    // Foreshortening can make the long edge look shorter than the short one.
    const a = readIndex(indexPatch(image, outline, false));
    const b = readIndex(indexPatch(image, outline, true));
    if (a && b && a !== b) return { card: null, single: false };
    if (a || b) return { card: a ?? b!, single: !a || !b };
  }
  return { card: null, single: false };
}

function inOrder(quads: Quad[]) {
  const points = quads.map((quad) => ({
    quad,
    x: quad.reduce((n, p) => n + p.x, 0) / 4,
    y: quad.reduce((n, p) => n + p.y, 0) / 4,
  }));
  // Choose the dominant direction of the row even for a vertical photo.
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);
  const axis = span(points.map((p) => p.x)) >= span(points.map((p) => p.y)) ? 'x' : 'y';
  return points.sort((a, b) => a[axis] - b[axis]).map((p) => p.quad);
}

function check(result: Reading) {
  const known = result.cards.filter(Boolean);
  assert(
    new Set(known).size === known.length,
    'Two cards look identical. Check the photo or enter by hand.',
  );
  return result;
}

export function readPhoto(image: CardImage, count: number): Reading {
  const { width: w, height: h, data } = image;
  assert(Number.isInteger(count) && count >= 1 && count <= 5, 'Choose one to five cards.');
  assert(
    Number.isInteger(w) &&
      Number.isInteger(h) &&
      Math.min(w, h) >= 120 &&
      w * h <= 3200000 &&
      data.length === 4 * w * h,
    'Try a closer picture with the whole card visible.',
  );
  const { white, regions } = paper(image);
  let best: Reading | undefined,
    score = 0,
    found = 0;
  // Seek light paper at several exposures. This also separates pale wood
  // from white cards while still accepting shadows on darker tables.
  const passes = [
    [0.68, 0],
    [0.89, 0],
    [0.49, 0],
    [0.96, 0],
  ];
  if (count > 1) passes.push([0.75, 0.48], [0.75, 0.56]);
  for (const [threshold, erosion] of passes) {
    if (erosion && best?.cards.every(Boolean)) break;
    const quads = regions(Math.max(38, Math.round(white * threshold)), erosion);
    if (quads.length > found) found = quads.length;
    if (quads.length !== count) continue;
    const readings = inOrder(quads).map((quad) => inspect(image, quad));
    const result = {
      cards: readings.map((r) => r.card),
      single: readings.flatMap((r, i) => (r.single ? [i] : [])),
    };
    const quality = result.cards.filter(Boolean).length * 6 - result.single.length;
    if (quality === count * 6) return check(result);
    if (quality > score) {
      best = result;
      score = quality;
    }
  }
  // An old, tightly cropped photo on white paper may have no visible
  // boundaries. Keep the two-corner reader for that specific layout.
  try {
    const cards = count === 1 ? [recognize(image, 'whole')] : readRow(image, count);
    return { cards, single: [] };
  } catch {
    if (count === 2 && !best?.cards.every(Boolean)) {
      const pair = readFan(image);
      if (pair && (!best || best.cards.every((c) => !c || pair.cards.includes(c))))
        return check(pair);
      if (!best)
        throw Error(
          'Fan the cards so one complete rank and suit on each is visible, or enter them by hand.',
        );
    }
    if (best) return check(best);
    if (found !== count)
      throw Error(
        'Could not isolate ' +
          count +
          (count === 1 ? ' card.' : ' cards.') +
          ' Leave a gap and show all edges on a contrasting surface.',
      );
    throw Error('Could not read the corners. Move closer, reduce glare or enter cards by hand.');
  }
}
