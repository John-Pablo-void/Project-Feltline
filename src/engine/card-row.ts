import { cards, type Variant } from './cards';
import { assert } from './model';
import { recognize, type CardImage } from './recognize';

// Use the same aspect ratio for the camera overlay and the cropped sensor image.
export function rowFrame(count: number) {
  assert(Number.isInteger(count) && count >= 2 && count <= 5, 'Choose two to five cards.');
  return { aspect: count * 0.74, scale: 0.94, width: Math.min(count * 420, 1600) };
}
export function fitFrame(width: number, height: number, guide: { aspect: number; scale: number }) {
  const h = Math.round(Math.min(height, width / guide.aspect) * guide.scale);
  const w = Math.round(h * guide.aspect);
  return {
    originX: Math.floor((width - w) / 2),
    originY: Math.floor((height - h) / 2),
    width: w,
    height: h,
  };
}

type Band = [number, number];
// Estimate the extent of the paper. Counting along both axes ignores isolated
// suit marks, table texture and gaps in the artwork on face cards.
function bands(samples: Uint16Array, minSize: number, gap: number): Band[] {
  let peak = 0;
  for (const n of samples) peak = Math.max(peak, n);
  const found: Band[] = [];
  let start = -1,
    end = -1;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] <= peak * 0.27) continue;
    if (start < 0 || i - end > gap) {
      if (start >= 0 && end - start >= minSize) found.push([start, end]);
      start = i;
    }
    end = i + 1;
  }
  if (start >= 0 && end - start >= minSize) found.push([start, end]);
  return found;
}

function extract({ width: w, data }: CardImage, [left, right]: Band, [top, bottom]: Band) {
  const width = right - left,
    height = bottom - top;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const from = ((top + y) * w + left) * 4;
    pixels.set(data.subarray(from, from + width * 4), y * width * 4);
  }
  return { width, height, data: pixels };
}

export function readRow(image: CardImage, count: number) {
  rowFrame(count);
  const { width: w, height: h, data } = image;
  const slot = w / count;
  assert(
    Number.isInteger(w) &&
      Number.isInteger(h) &&
      slot >= 180 &&
      h >= 240 &&
      w <= 2400 &&
      h <= 1600 &&
      w * h <= 2000000 &&
      data.length === 4 * w * h,
    'Use a closer landscape photo with all the cards in one row.',
  );
  const columns = new Uint16Array(w);
  const paper = new Uint8Array(w * h);
  for (let i = 0; i < paper.length; i++) {
    const j = i * 4;
    if (data[j + 3] > 170 && Math.min(data[j], data[j + 1], data[j + 2]) > 115) {
      paper[i] = 1;
      columns[i % w]++;
    }
  }
  const spans = bands(columns, slot * 0.46, Math.floor(slot * 0.008));
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    // On a pale table the gaps disappear. Fall back to the marked guide cells.
    const x: Band = [Math.round(slot * i), Math.round(slot * (i + 1))];
    const bounds = spans.length === count ? spans[i] : x;
    const rows = new Uint16Array(h);
    for (let y = 0; y < h; y++)
      for (let j = bounds[0]; j < bounds[1]; j++) rows[y] += paper[y * w + j];
    const heights = bands(rows, slot * 0.72, slot * 0.05);
    const y: Band = heights.length === 1 ? heights[0] : [0, h];
    let card: string;
    try {
      card = recognize(extract(image, bounds, y), 'whole');
    } catch {
      throw Error(
        'Check card ' + (i + 1) + ' from the left. Show both corners or enter it manually.',
      );
    }
    assert(!result.includes(card), 'Two cards look identical. Check the row and try again.');
    result.push(card);
  }
  return result;
}

// A board photo covers the entire street. A hand photo adds cards to the
// current private selection. Single scans always append just one card.
export function scanAdditions(
  scanned: string[],
  selected: string[],
  limit: number,
  variant?: Variant,
  board?: string[],
) {
  const rescan = board === undefined && scanned.length > 1;
  if (rescan) {
    assert(
      scanned.length >= 3 && selected.every((c, i) => c === scanned[i]),
      'These cards differ from your board. Keep the same order or correct the board first.',
    );
  }
  const added = rescan ? scanned.slice(selected.length) : scanned;
  assert(added.length > 0 && selected.length + added.length <= limit, 'Check the number of cards.');
  const all = [...(board ?? []), ...selected, ...added];
  cards(all, all.length, variant);
  return added;
}
