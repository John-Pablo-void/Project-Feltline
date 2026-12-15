import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { indexCandidates } from '../src/engine/recognize';
import { fanPhoto } from './fan-deck';

// Fit a small, regularized logistic model to reject false index pairs (pips,
// illustrations, reversed order, broken digits). Only coefficients ship.
async function train() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const rows: { features: number[]; label: number }[] = [];
  const samples = 416;
  try {
    const page = await browser.newPage();
    const card = (n: number) => '23456789TJQKA'[n % 13] + 'cdhs'[Math.floor(n / 13) % 4];
    for (let i = 0; i < samples; i++) {
      const n = i % 52,
        group = Math.floor(i / 52);
      const style = (['printed', 'sans', 'mono', 'serif'] as const)[group % 4];
      const size = 355 + ((i * 101) % 412);
      const { image, labels } = await fanPhoto(
        page,
        [card(n), card(n + 9 + group * 4)],
        (i * 137.5 + 5) % 360,
        10 + ((i * 7) % 34),
        style,
        size,
        48 + ((i * 13) % 93),
        ['#155035', '#fefefe', '#756b61'][i % 3],
        0.72 + 0.05 * (i % 5),
      );
      for (const { card, x, y, features } of indexCandidates(image)) {
        const valid = labels.some(
          (l) => l.card === card && Math.hypot(l.x - x, l.y - y) < size * 0.021,
        );
        rows.push({ features, label: Number(valid) });
      }
    }
  } finally {
    await browser.close();
  }
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  const mean = rows[0].features.map((_, j) => sum((r) => r.features[j]) / rows.length);
  const sd = mean.map((m, j) => Math.sqrt(sum((r) => (r.features[j] - m) ** 2) / rows.length));
  for (const row of rows)
    row.features = row.features.map((f, j) => (f - mean[j]) / sd[j]).concat(1);
  const w = Array(mean.length + 1).fill(0) as number[];
  for (let epoch = 0; epoch < 1400; epoch++) {
    const grad = w.map((x) => 0.0006 * x);
    for (const { features, label } of rows) {
      const logit = features.reduce((n, x, j) => n + w[j] * x, 0);
      const e = (1 / (1 + Math.exp(-logit)) - label) / rows.length;
      for (let j = 0; j < w.length; j++) grad[j] += features[j] * e;
    }
    for (let j = 0; j < w.length; j++) w[j] -= 0.48 * grad[j];
  }
  // Fold normalization into the weights for the device.
  const weights = mean.map((_, i) => w[i] / sd[i]);
  const bias = mean.reduce((n, m, i) => n - weights[i] * m, w.at(-1)!);
  const round = (n: number) => Number(n.toFixed(7));
  console.log({ samples, correct: sum((r) => r.label), negative: sum((r) => 1 - r.label) });
  writeFileSync(
    'src/engine/overlap-model.json',
    JSON.stringify({ bias: round(bias), weights: weights.map(round) }, null, 2) + '\n',
  );
}
void train();
