import { test, expect, type Page } from '@playwright/test';
import { decode } from 'jpeg-js';
import { readRow } from '../src/engine/card-row';
import { deck } from '../src/engine/cards';

// Rasterized arrays are independent of the recognition templates. Vary skew,
// margin, paper and separation rather than pasting the reader's reference masks.
async function photo(page: Page, cards: string[], style = 'felt') {
  const body = await page.evaluate(
    ({ cards, style }) => {
      const c = document.createElement('canvas');
      c.width = 320 * cards.length;
      c.height = style === 'loose' ? 680 : 452;
      const x = c.getContext('2d')!;
      x.fillStyle = style === 'white' ? '#fcfcfc' : '#063732';
      x.fillRect(0, 0, c.width, c.height);
      cards.forEach(([rank, suit], i) => {
        x.save();
        x.translate(
          i * 320 + 160 + (style === 'loose' ? (i % 2 ? 12 : -12) : 0),
          c.height / 2 + (style === 'loose' ? (i % 2 ? -21 : 17) : 0),
        );
        x.rotate((i % 2 ? -1 : 1) * 0.024);
        x.scale(0.76, 0.76);
        x.fillStyle = '#fff9eb';
        x.fillRect(-182, -269, 364, 538);
        x.fillStyle = 'hd'.includes(suit) ? '#c61628' : '#181819';
        x.font = '146px "Liberation Serif"';
        x.textAlign = 'center';
        const glyph = '♣♦♥♠'['cdhs'.indexOf(suit)];
        x.fillText(glyph, 0, 45);
        for (const flip of [false, true]) {
          if (style === 'hidden' && i === 1 && flip) break;
          x.font = 'bold 55px "Liberation Sans"';
          x.fillText(rank === 'T' ? '10' : rank, -144, -216, 58);
          x.font = '48px "Liberation Sans"';
          x.fillText(glyph, -144, -169);
          x.rotate(Math.PI);
        }
        x.restore();
      });
      return c.toDataURL('image/jpeg', 0.91).split(',')[1];
    },
    { cards, style },
  );
  return Buffer.from(body, 'base64');
}

test('read rows of two to five cards in order and refuse duplicates and missing indices', async ({
  page,
}) => {
  const samples = deck();
  for (let i = 0; i < samples.length; i += 5) {
    const cards = samples.slice(i, i + 5);
    const frame = decode(await photo(page, cards), { useTArray: true });
    expect(readRow(frame, cards.length)).toEqual(cards);
  }
  for (const style of ['white', 'loose']) {
    const cards = ['Ts', 'Jd', '3c', 'Kh'];
    expect(readRow(decode(await photo(page, cards, style), { useTArray: true }), 4)).toEqual(cards);
  }
  const dup = decode(await photo(page, ['As', 'As']), { useTArray: true });
  expect(() => readRow(dup, 2)).toThrow(/identical/);
  const covered = decode(await photo(page, ['As', '8h', 'Qd'], 'hidden'), { useTArray: true });
  expect(() => readRow(covered, 3)).toThrow(/card 2/);
  expect(() => readRow(covered, 4)).toThrow();
});

async function tap(p: Page, ...names: string[]) {
  await p.bringToFront();
  for (const name of names) await p.getByRole('button', { name, exact: true }).last().click();
}
async function scan(p: Page, list: string[]) {
  const buffer = await photo(p, list);
  const waiting = p.waitForEvent('filechooser');
  await tap(p, 'Choose photo');
  await (await waiting).setFiles({ name: 'cards.jpg', mimeType: 'image/jpeg', buffer });
}
async function flop(h: Page, g: Page) {
  await h.goto('/');
  await tap(h, 'Multi-phone', 'Host room');
  await h.getByLabel('Your name').fill('Rose');
  await tap(h, 'Open room');
  const code = (await h.getByTestId('room-code').textContent())!;
  await g.goto('/');
  await tap(g, 'Multi-phone', 'Join room');
  await g.getByLabel('Your name').fill('Sam');
  await g.getByLabel('Room code').fill(code);
  await tap(g, 'Connect');
  await tap(h, 'Start game', 'Call 5');
  await tap(g, 'Check');
  await expect(h.getByRole('button', { name: 'Board', exact: true })).toBeVisible();
  await expect(g.getByRole('button', { name: 'Board', exact: true })).toHaveCount(0);
}
const three = ['As', 'Ks', 'Js'],
  four = [...three, '8h'],
  five = [...four, '2c'];
async function next(h: Page, g: Page) {
  await tap(g, 'Check');
  await tap(h, 'Check');
}
test('host scans 3, 4 and 5, then each phone scans two private cards', async ({
  page: h,
  context,
}) => {
  test.setTimeout(150000);
  const g = await context.newPage();
  await flop(h, g);
  await tap(h, 'Board', 'Scan');
  await scan(h, three);
  await expect(g.getByText('A♠', { exact: true })).toHaveCount(0);
  await tap(h, 'Add 3 cards', 'Save flop');
  await expect(g.getByText('A♠', { exact: true })).toBeVisible();
  await next(h, g);
  await tap(h, 'Board', 'Scan');
  await scan(h, ['Ah', 'Ks', 'Js', '8h']);
  await expect(h.getByText(/differ from your board/)).toBeVisible();
  await expect(h.getByRole('button', { name: 'Add card' })).toBeDisabled();
  await tap(h, 'Scan again');
  await scan(h, four);
  await tap(h, 'Add card', 'Save turn');
  await expect(g.getByText('8♥', { exact: true })).toBeVisible();
  await next(h, g);
  await tap(h, 'Board', 'Scan');
  await scan(h, five);
  await tap(h, 'Add card', 'Save river');
  await expect(g.getByText('2♣', { exact: true })).toBeVisible();
  await next(h, g);
  await tap(h, 'Enter cards');
  await expect(h.getByLabel('Remove A of spades')).toBeVisible();
  await tap(h, 'Confirm board');
  await tap(g, 'Scan');
  await scan(g, ['As', 'Qh']);
  await expect(g.getByText(/Duplicate card/)).toBeVisible();
  await tap(g, 'Scan again');
  await scan(g, ['7d', 'Qh']);
  await tap(g, 'Add 2 cards');
  await expect(h.getByText('7♦', { exact: true })).toHaveCount(0);
  await tap(g, 'Confirm my cards');
  await tap(h, 'Scan');
  await scan(h, ['Qs', 'Ts']);
  await tap(h, 'Add 2 cards', 'Confirm my cards');
  await expect(h.getByText('Main · Rose · Royal Flush', { exact: true })).toBeVisible();
  await tap(h, 'Review awards', 'Distribute');
  await expect(g.getByTestId('moment-win')).toContainText('Rose won!');
});
test('a flop scan can be completed manually on later streets or together at showdown', async ({
  page: h,
  context,
}) => {
  test.setTimeout(130000);
  const g = await context.newPage();
  await flop(h, g);
  await h.setViewportSize({ width: 568, height: 320 });
  await tap(h, 'Board', 'Scan');
  await scan(h, three);
  await tap(h, 'Add 3 cards', 'Save flop');
  await next(h, g);
  await tap(h, 'Board', '♥ Hearts', '8 of hearts', 'Save turn');
  await next(h, g);
  await tap(h, 'Board', '♣ Clubs', '2 of clubs', 'Save river');
  await next(h, g);
  await tap(h, 'Enter cards');
  await expect(h.getByLabel('Remove 2 of clubs')).toBeVisible();
  await tap(h, 'Clear', 'Scan');
  await scan(h, three);
  await tap(h, 'Add 3 cards', '♥ Hearts', '8 of hearts', '♣ Clubs', '2 of clubs', 'Confirm board');
  await expect(g.getByText('8♥', { exact: true })).toBeVisible();
  await expect(g.getByText('2♣', { exact: true })).toBeVisible();
});

test('the live camera crop reads a simulated landscape flop before confirmation', async ({
  page: h,
  context,
}) => {
  test.setTimeout(90000);
  const g = await context.newPage();
  await flop(h, g);
  const encoded = (await photo(h, three)).toString('base64');
  // Give CameraView a real video stream from a synthetic canvas. No hardware
  // or photos from the device are accessed during this test.
  await h.evaluate(async (encoded) => {
    const image = new Image();
    image.src = 'data:image/jpeg;base64,' + encoded;
    await image.decode();
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d')!;
      const draw = () => {
        ctx.fillStyle = '#063732';
        ctx.fillRect(0, 0, 1280, 720);
        ctx.drawImage(image, 40, 90, 1200, 540);
      };
      draw();
      const stream = canvas.captureStream(12);
      const ticker = setInterval(() => {
        if (stream.active) draw();
        else clearInterval(ticker);
      }, 90);
      return stream;
    };
  }, encoded);
  await tap(h, 'Board', 'Scan', 'Use camera', 'Read 3 cards');
  await expect(h.getByRole('button', { name: 'Add 3 cards' })).toBeVisible();
  await expect(g.getByText('A♠', { exact: true })).toHaveCount(0);
  await tap(h, 'Add 3 cards', 'Save flop');
  for (const name of ['A♠', 'K♠', 'J♠'])
    await expect(g.getByText(name, { exact: true })).toBeVisible();
});
