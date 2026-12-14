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

test('card corners tolerate rotation, shaded paper, small print and a table edge', async ({
  page,
}) => {
  const cards = deck();
  for (const angle of [-13, 12]) {
    const samples = await page.evaluate(
      ({ angle, cards }) =>
        cards.map(([rank, suit], i) => {
          const c = document.createElement('canvas');
          c.width = 200;
          c.height = 303;
          const ctx = c.getContext('2d')!;
          ctx.fillStyle = '#fffcf6';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.translate(100, 148);
          ctx.rotate((angle * Math.PI) / 180);
          ctx.fillStyle = '#104532';
          ctx.fillRect(-240, -300, 161, 625);
          ctx.fillStyle = 'hd'.includes(suit) ? '#b71322' : '#161617';
          ctx.textAlign = 'center';
          ctx.font = 'bold 80px "Liberation Serif"';
          ctx.fillText(rank === 'T' ? '10' : rank, 0, -12);
          ctx.font = '66px "Liberation Serif"';
          ctx.fillText('♣♦♥♠'['cdhs'.indexOf(suit)], 0, 70);
          ctx.resetTransform();
          const shade = ctx.createLinearGradient(0, 0, 85, 275);
          shade.addColorStop(0, 'rgba(8,9,13,.61)');
          shade.addColorStop(1, 'rgba(8,9,13,.04)');
          ctx.fillStyle = shade;
          ctx.fillRect(0, 0, c.width, c.height);
          for (let j = 0; j < 7; j++) ctx.fillRect((31 * i + 5 * j) % 190, 35 * j, 2, 2);
          return c.toDataURL('image/jpeg', 0.82).split(',')[1];
        }),
      { angle, cards },
    );
    for (const [i, sample] of samples.entries()) {
      const pixels = decode(Buffer.from(sample, 'base64'), { useTArray: true });
      expect(recognize(pixels), angle + '° · ' + cards[i]).toBe(cards[i]);
    }
  }
});

test('whole cards require two readable matching opposite indices', async ({ page }) => {
  const cards = deck();
  const images = await page.evaluate(
    (cards) =>
      [...cards, 'different', 'missing'].map((test, index) => {
        const canvas = document.createElement('canvas');
        canvas.width = 420;
        canvas.height = 592;
        const c = canvas.getContext('2d')!;
        c.fillStyle = '#0c332a';
        c.fillRect(0, 0, 420, 592);
        c.translate(210, 296);
        c.rotate((index % 2 ? 1 : -1) * 0.05);
        c.fillStyle = '#fff9eb';
        c.fillRect(-182, -269, 364, 538);
        const card = test.length === 2 ? test : 'Ah';
        c.fillStyle = '#20393a';
        c.fillRect(-78, -195, 156, 390);
        for (const flip of [false, true]) {
          if (flip && test === 'missing') break;
          const [rank, suit] = flip && test === 'different' ? 'Kd' : card;
          c.fillStyle = 'hd'.includes(suit) ? '#c61628' : '#181819';
          c.font = 'bold 55px "Liberation Sans"';
          c.textAlign = 'center';
          c.fillText(rank === 'T' ? '10' : rank, -144, -216, 58);
          c.font = '48px "Liberation Sans"';
          const glyph = '♣♦♥♠'['cdhs'.indexOf(suit)];
          c.fillText(glyph, -144, -169);
          // Printed pips can intrude into the index window on a full card.
          c.font = '62px "Liberation Serif"';
          c.fillText(glyph, -91, -154);
          c.rotate(Math.PI);
        }
        return canvas.toDataURL('image/jpeg', 0.88).split(',')[1];
      }),
    cards,
  );
  for (const [i, sample] of images.entries()) {
    const pixels = decode(Buffer.from(sample, 'base64'), { useTArray: true });
    if (i < cards.length) expect(recognize(pixels, 'whole'), cards[i]).toBe(cards[i]);
    else expect(() => recognize(pixels, 'whole')).toThrow();
  }
});
