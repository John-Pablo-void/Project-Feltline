import { test, expect } from '@playwright/test';
import { decode } from 'jpeg-js';
import { recognize } from '../src/engine/recognize';
import { deck } from '../src/engine/cards';

// Rasterize the corner independently of the bundled occupancy masks. Compression
// and the thin tip of a spade used to turn all 13 spades into clubs in two fonts.
test('offline card reader distinguishes all four suits in JPEG card corners', async ({ page }) => {
  const cards = deck();
  for (const font of ['Liberation Serif', 'DejaVu Sans', 'Liberation Sans', 'DejaVu Serif']) {
    const images = await page.evaluate(
      ({ font, cards }) =>
        cards.map(([value, suit]) => {
          const c = document.createElement('canvas');
          c.width = 200;
          c.height = 303;
          const ctx = c.getContext('2d')!;
          ctx.fillStyle = '#fffcf6';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.textAlign = 'center';
          ctx.fillStyle = 'hd'.includes(suit) ? '#c61628' : '#181819';
          ctx.font = 'bold 132px "' + font + '"';
          ctx.fillText(value === 'T' ? '10' : value, 100, 136);
          ctx.font = '105px "' + font + '"';
          ctx.fillText('♣♦♥♠'['cdhs'.indexOf(suit)], 100, 255);
          return c.toDataURL('image/jpeg', 0.91).split(',')[1];
        }),
      { font, cards },
    );
    for (const [i, image] of images.entries()) {
      const pixels = decode(Buffer.from(image, 'base64'), {
        useTArray: true,
        maxMemoryUsageInMB: 24,
      });
      expect(recognize(pixels), font + ' · ' + cards[i]).toBe(cards[i]);
    }
  }
});
