import templates from './templates.json';
import { values } from './cards';
import { assert } from './model';
type Image = { width: number; height: number; data: Uint8Array };
const retry =
  'Centre the upright rank and suit on white, in even light. Try again or enter manually.';
// Isolated top-left index, with rank above suit. Reject weak matches instead of guessing.
export function recognize({ width: w, height: h, data }: Image) {
  const pixels = w * h;
  assert(w >= 30 && h >= 50 && pixels <= 1000000 && data.length === 4 * pixels, retry);
  const levels = new Uint8Array(pixels),
    hist = new Uint32Array(256);
  for (let i = 0; i < pixels; i++) {
    const j = 4 * i;
    levels[i] = Math.round(data[j] * 0.25 + data[j + 1] * 0.55 + data[j + 2] * 0.2);
    hist[levels[i]]++;
  }
  function quantile(n: number) {
    let k = 0;
    for (let i = 0; i < 256; i++) {
      k += hist[i];
      if (k >= pixels * n) return i;
    }
    return 255;
  }
  const paper = quantile(0.8),
    ink = quantile(0.035);
  assert(paper - ink > 45, retry);
  const threshold = ink + (paper - ink) * 0.53;
  const bands: { top: number; end: number }[] = [];
  for (let y = 0; y < h; y++) {
    // A pointed spade starts with just a couple of pixels. Cropping those
    // flattens its tip into a club. Require adjacent ink to ignore speckles.
    let inkPair = false;
    for (let x = 1; x < w; x++) {
      const i = y * w + x;
      if (levels[i - 1] < threshold && levels[i] < threshold) {
        inkPair = true;
        break;
      }
    }
    if (!inkPair) continue;
    const band = bands.at(-1);
    if (band && y - band.end < Math.max(2, h * 0.015)) band.end = y;
    else bands.push({ top: y, end: y });
  }
  const parts = bands.filter((b) => b.end - b.top > h * 0.1);
  assert(parts.length === 2, retry);
  function match({ top, end }: (typeof parts)[number], rank: boolean) {
    let left = w,
      right = 0,
      red = 0,
      area = 0;
    for (let x = 0; x < w; x++) {
      let n = 0;
      for (let y = top; y <= end; y++) {
        const i = y * w + x;
        if (levels[i] < threshold) {
          n++;
          area++;
          if (data[i * 4] > data[i * 4 + 1] + 35) red++;
        }
      }
      if (n > 1) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
    assert(right - left > 6, retry);
    const choices = rank ? values : red > area * 0.4 ? 'hd' : 'cs';
    const scores = [...choices]
      .map((key) => {
        const refs: string[] = (templates as Record<string, string[]>)[key];
        const dist = Math.min(
          ...refs.map((ref) => {
            let diff = 0;
            for (let i = 0; i < 252; i++) {
              const x = left + Math.floor((((i % 14) + 0.5) * (right - left + 1)) / 14);
              const y = top + Math.floor(((Math.floor(i / 14) + 0.5) * (end - top + 1)) / 18);
              if (levels[y * w + x] < threshold !== (ref[i] === '1')) diff++;
            }
            return diff;
          }),
        );
        return { key, dist };
      })
      .sort((a, b) => a.dist - b.dist);
    assert(scores[0].dist < 70 && scores[1].dist - scores[0].dist >= 3, retry);
    return scores[0].key;
  }
  return match(parts[0], true) + match(parts[1], false);
}
