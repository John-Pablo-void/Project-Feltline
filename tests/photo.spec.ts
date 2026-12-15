import { test, expect, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { decode } from 'jpeg-js';
import { readPhoto } from '../src/engine/card-photo';
import { readLooseCorner } from '../src/engine/recognize';

// Model a camera facing a sloping table. Project independent scanlines of
// the artwork into a JPEG, without using any geometry from the reader.
async function shot(page: Page, cards: string[], degrees: number, hide = 0) {
  const b64 = await page.evaluate(
    ({ cards, degrees, hide }) => {
      const a = (degrees * Math.PI) / 180,
        cos = Math.abs(Math.cos(a)),
        sin = Math.abs(Math.sin(a));
      const canvas = document.createElement('canvas'),
        tw = cards.length * 368;
      canvas.width = Math.ceil(tw * cos + 615 * sin + 165);
      canvas.height = Math.ceil(tw * sin + 615 * cos + 126);
      const c = canvas.getContext('2d')!;
      const shade = c.createLinearGradient(0, 0, canvas.width, canvas.height);
      shade.addColorStop(0, '#744222');
      shade.addColorStop(1, '#153e32');
      c.fillStyle = shade;
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.translate(canvas.width / 2 - 33, canvas.height / 2 + 17);
      c.rotate(a);
      cards.forEach(([rank, suit], i) => {
        const sample = document.createElement('canvas');
        sample.width = 310;
        sample.height = 440;
        const x = sample.getContext('2d')!;
        x.fillStyle = '#fffbec';
        x.beginPath();
        x.roundRect(0, 0, 310, 440, 17);
        x.fill();
        x.textAlign = 'center';
        x.fillStyle = 'hd'.includes(suit) ? '#c21428' : '#232427';
        const glyph = '♣♦♥♠'['cdhs'.indexOf(suit)];
        x.font = '114px "Liberation Serif"';
        x.fillText(glyph, 155, 250);
        for (let corner = 0; corner < 2; corner++) {
          if (i !== 1 || corner >= hide) {
            x.font = 'bold 47px "Liberation Sans"';
            x.fillText(rank === 'T' ? '10' : rank, 33, 45, 50);
            x.font = '42px "Liberation Sans"';
            x.fillText(glyph, 33, 85);
          }
          x.translate(310, 440);
          x.rotate(Math.PI);
        }
        c.save();
        c.translate((i - (cards.length - 1) / 2) * 368, i % 2 ? 34 : -44);
        c.rotate(i % 2 ? -0.135 : 0.115);
        for (let y = 0; y < 440; y++) {
          const d = (y - 220) / 440;
          const k = 1 / (1 + 0.28 * d);
          c.drawImage(sample, 0, y, 310, 1, -155 * k + d * 35 * k, d * 365 * k, 310 * k, 1.8);
        }
        c.restore();
      });
      return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
    },
    { cards, degrees, hide },
  );
  return decode(Buffer.from(b64, 'base64'), { useTArray: true, maxResolutionInMP: 4 });
}
test('full frame locates independently tilted cards in a sloping photo at any rotation', async ({
  page,
}) => {
  const cards = ['As', 'Kd', 'Th', '7c', '4h'];
  for (const [count, angle] of [
    [1, 38],
    [1, 247],
    [2, 11],
    [2, 64],
    [2, 137],
    [2, 288],
    [3, 0],
    [3, 90],
    [3, 167],
    [4, 209],
    [4, 270],
    [5, 359],
    [5, 92],
  ]) {
    const sample = cards.slice(0, count);
    const result = readPhoto(await shot(page, sample, angle), count);
    expect.soft(result.cards.slice().sort(), count + ' at ' + angle + '°').toEqual(sample.sort());
  }
});
test('mark obscured corners for review, reject duplicate cards, wrong count and bad buffers', async ({
  page,
}) => {
  const sample = ['As', 'Kd', 'Th'];
  const weak = readPhoto(await shot(page, sample, 0, 1), 3);
  expect(weak.cards).toEqual(sample);
  expect(weak.single).toContain(1);
  const incomplete = readPhoto(await shot(page, sample, 0, 2), 3);
  expect(incomplete.cards).toEqual(['As', null, 'Th']);
  const pair = await shot(page, ['As', 'As'], 28);
  expect(() => readPhoto(pair, 2)).toThrow(/identical/);
  expect(() => readPhoto(pair, 3)).toThrow();
  expect(() => readPhoto({ ...pair, data: new Uint8Array(0) }, 2)).toThrow();
});
test('rank and suit only can be turned sideways or upside down', async ({ page }) => {
  for (const angle of [37, 90, 166, 224, 270, 314]) {
    const raw = await page.evaluate((angle) => {
      const c = document.createElement('canvas');
      c.width = c.height = 310;
      const x = c.getContext('2d')!;
      x.fillStyle = '#fff9ef';
      x.fillRect(0, 0, 310, 310);
      x.translate(155, 155);
      x.rotate((angle * Math.PI) / 180);
      x.fillStyle = '#b1131f';
      x.font = 'bold 106px "Liberation Sans"';
      x.textAlign = 'center';
      x.fillText('K', 0, -14);
      x.font = '86px "Liberation Sans"';
      x.fillText('♥', 0, 69);
      return c.toDataURL('image/jpeg', 0.9).split(',')[1];
    }, angle);
    const img = decode(Buffer.from(raw, 'base64'), { useTArray: true });
    expect(readLooseCorner(img), String(angle)).toBe('Kh');
  }
});

test('read every printed CC0 card with pip and court artwork intact', async ({ page }) => {
  const printed: Record<string, ComponentType<{ width: number; height: number }>> = createRequire(
    __filename,
  )('@letele/playing-cards/dist/index.esm.js');
  const deck = Object.entries(printed).filter(([key]) => /^[HSDC]/.test(key));
  expect(deck).toHaveLength(52);
  for (const [key, Card] of deck) {
    const id = key.slice(1).toUpperCase().replace('10', 'T') + key[0].toLowerCase();
    const svg = renderToStaticMarkup(createElement(Card, { width: 410, height: 574 }));
    const b64 = await page.evaluate(async (svg) => {
      const im = new Image();
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await im.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 616;
      canvas.height = 718;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#175b52';
      ctx.fillRect(0, 0, 616, 718);
      ctx.translate(300, 342);
      ctx.rotate(-0.255);
      ctx.drawImage(im, -205, -287, 410, 574);
      return canvas.toDataURL('image/jpeg', 0.92).split(',')[1];
    }, svg);
    const image = decode(Buffer.from(b64, 'base64'), { useTArray: true });
    expect(readPhoto(image, 1).cards, id).toEqual([id]);
  }
});
