import { test } from 'node:test';
import { strict as a } from 'node:assert';
import { recognize } from '../src/engine/recognize';
import { deck } from '../src/engine/cards';
import samples from '../src/engine/templates.json';
test('card index classifier accepts clean rank and suit pairs, rejects blank or clipped scans', () => {
  const width = 100,
    height = 180,
    data = new Uint8Array(width * height * 4),
    image = { data, width, height };
  a.throws(() => recognize(image));
  const templates: Record<string, string[]> = samples;
  for (const card of deck()) {
    data.fill(240);
    for (let j = 0; j < 2; j++) {
      const sample = templates[card[j]][0];
      for (let i = 0; i < 252; i++)
        if (sample[i] === '1')
          for (let x = 0; x < 4; x++)
            for (let y = 0; y < 4; y++) {
              const index =
                4 * ((9 + j * 88 + Math.floor(i / 14) * 4 + y) * width + 22 + (i % 14) * 4 + x);
              data[index] = 'hd'.includes(card[1]) ? 176 : 23;
              data[index + 1] = 15;
              data[index + 2] = 25;
            }
      if (!j) a.throws(() => recognize(image));
    }
    a.equal(recognize(image), card);
  }
});
