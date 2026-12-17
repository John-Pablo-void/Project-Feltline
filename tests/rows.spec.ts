import { test, expect, type Page } from '@playwright/test';
import { fanPhoto } from '../scripts/fan-deck';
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
          if (i === 1 && (style === 'blank' || (style === 'hidden' && flip))) break;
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
async function scan(p: Page, list: string[], style = 'felt') {
  const buffer = await photo(p, list, style);
  const waiting = p.waitForEvent('filechooser');
  await tap(p, 'Choose photo');
  await (await waiting).setFiles({ name: 'cards.jpg', mimeType: 'image/jpeg', buffer });
}
async function deal(h: Page, g: Page) {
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
  await tap(h, 'Start game');
}
async function flop(h: Page, g: Page) {
  await deal(h, g);
  await tap(h, 'Call 5');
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
  await scan(h, [...four].reverse());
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
  const { jpeg } = await fanPhoto(g, ['7d', 'Qh'], 35, 29, 'sans');
  const file = g.waitForEvent('filechooser');
  await tap(g, 'Choose photo');
  await (
    await file
  ).setFiles({ name: 'hand.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') });
  await expect(g.getByText(/Only one corner/)).toBeVisible();
  await expect(g.getByText('7♦', { exact: true })).toHaveCount(0);
  await g.getByRole('button', { name: 'Hold to show cards' }).hover();
  await g.mouse.down();
  await expect(g.getByText('7♦', { exact: true })).toBeVisible();
  await g.mouse.up();
  await expect(g.getByText('7♦', { exact: true })).toHaveCount(0);
  await tap(g, 'Add 2 cards');
  await expect(h.getByText('7♦', { exact: true })).toHaveCount(0);
  await tap(g, 'Confirm cards');
  await tap(h, 'Scan');
  await scan(h, ['Qs', 'Ts']);
  await tap(h, 'Add 2 cards', 'Confirm cards');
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
  await scan(h, three, 'blank');
  await expect(h.getByText(/fill in the missing/)).toBeVisible();
  await tap(h, 'Add 2 cards', 'K of spades', 'Save flop');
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

test('waiting players can add private cards from the action row until their hand is complete', async ({
  page: h,
  context,
}) => {
  const g = await context.newPage();
  await deal(h, g);
  await g.setViewportSize({ width: 568, height: 320 });
  const hint = (p: Page) => p.getByRole('button', { name: /^(Add my cards|Finish adding cards)$/ });
  await expect(g.getByText('Rose to act')).toBeVisible();
  await expect(hint(h)).toHaveCount(0);
  const position = await hint(g).boundingBox();
  expect(position!.y).toBeGreaterThan(260);
  await tap(g, 'Add my cards', 'Q of spades', 'Save my cards');
  await expect(hint(g)).toHaveText('Finish adding cards');
  await expect(h.getByText('Q♠', { exact: true })).toHaveCount(0);
  await tap(h, 'Call 5');
  await expect(g.getByRole('button', { name: 'Check', exact: true })).toBeVisible();
  await expect(hint(g)).toHaveCount(0);
  await expect(h.getByText('Sam to act')).toBeVisible();
  await tap(h, 'Add my cards', 'A of spades', 'K of spades', 'Save my cards');
  await expect(h.getByText('Sam to act')).toBeVisible();
  await expect(hint(h)).toHaveCount(0);
  await tap(g, 'Check', 'Check');
  await tap(g, 'Finish adding cards');
  await expect(g.getByLabel('Remove Q of spades')).toBeVisible();
  await tap(g, '10 of spades', 'Save my cards');
  await expect(g.getByText('Rose to act')).toBeVisible();
  await expect(hint(g)).toHaveCount(0);
  await expect(g.getByRole('button', { name: 'My cards', exact: true })).toBeVisible();
});

test('private cards from the deal survive bets without being sent or shown until reviewed', async ({
  page: h,
  context,
}) => {
  test.setTimeout(150000);
  const g = await context.newPage();
  await deal(h, g);
  await h.setViewportSize({ width: 568, height: 320 });
  await tap(h, 'My cards', 'Q of spades', '10 of spades', 'Save my cards');
  await tap(g, 'My cards', 'Scan');
  await scan(g, ['7d', 'Qh']);
  await tap(g, 'Add 2 cards');
  await tap(h, 'Call 5');
  await expect(g.getByLabel('Remove 7 of diamonds')).toBeVisible();
  await tap(g, 'Save my cards', 'Check');
  for (const p of [h, g]) {
    for (const text of ['Q♠', '7♦'])
      await expect(p.getByText(text, { exact: true })).toHaveCount(0);
    expect(
      await p.evaluate(() =>
        Object.values(localStorage).some((value: string) => /"(?:Qs|7d|Qh|Ts)"/.test(value)),
      ),
    ).toBe(false);
  }
  await tap(h, 'Board', 'Scan');
  await scan(h, three);
  await tap(h, 'Add 3 cards', 'Save flop');
  await tap(g, 'My cards');
  await expect(g.getByRole('button', { name: 'A of spades', exact: true })).toBeDisabled();
  await tap(g, 'Back to table');
  for (let i = 0; i < 3; i++) await next(h, g);
  await tap(h, 'Enter cards', '♥ Hearts', '8 of hearts', '♣ Clubs', '2 of clubs', 'Confirm board');
  await expect(g.getByText('Confirm your cards')).toBeVisible();
  await expect(g.getByText('7♦', { exact: true })).toHaveCount(0);
  const eye = h.getByRole('button', { name: 'Hold to show cards' });
  const queen = h.getByLabel('Q of spades', { exact: true });
  await expect(queen).toHaveCount(0);
  await expect(h.getByRole('button', { name: 'Confirm cards' })).toBeInViewport({ ratio: 1 });
  await eye.hover();
  await h.mouse.down();
  await expect(queen).toBeVisible();
  await expect(g.getByText('Q♠', { exact: true })).toHaveCount(0);
  await h.mouse.up();
  await expect(queen).toHaveCount(0);
  await h.mouse.down();
  await expect(queen).toBeVisible();
  await h.mouse.move(5, 5);
  await expect(queen).toHaveCount(0);
  await h.mouse.up();
  await eye.hover();
  await h.mouse.down();
  await expect(queen).toBeVisible();
  await h.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(queen).toHaveCount(0);
  await h.mouse.up();
  await eye.focus();
  await h.keyboard.down('Space');
  await expect(queen).toBeVisible();
  await h.keyboard.up('Space');
  await expect(queen).toHaveCount(0);
  await tap(h, 'Edit cards', 'Remove Q of spades', 'Q of spades');
  await expect(queen).toHaveCount(0);
  await tap(h, 'Confirm cards');
  await expect(h.getByRole('button', { name: 'Review awards' })).toHaveCount(0);
  await tap(h, 'Correct cards', 'Review cards', 'Confirm cards');
  await tap(g, 'Confirm cards');
  await tap(h, 'Review awards', 'Distribute', 'Next hand', 'My cards');
  await expect(h.getByLabel('Remove Q of spades')).toHaveCount(0);
  await expect(h.getByRole('button', { name: 'Save my cards' })).toBeDisabled();
});

test('partial and conflicting drafts remain hidden and must be fixed before confirming', async ({
  page: h,
  context,
}) => {
  const g = await context.newPage();
  await deal(h, g);
  await g.setViewportSize({ width: 568, height: 320 });
  await tap(h, 'My cards', 'Q of spades', 'Save my cards', 'Call 5');
  await tap(g, 'My cards', 'J of spades', '9 of spades', 'Save my cards', 'Check');
  for (let i = 0; i < 3; i++) await next(h, g);
  await tap(
    h,
    'Enter cards',
    'A of spades',
    'K of spades',
    'J of spades',
    '♥ Hearts',
    '8 of hearts',
    '♣ Clubs',
    '2 of clubs',
    'Confirm board',
  );
  for (const p of [h, g]) {
    const confirm = p.getByRole('button', { name: 'Confirm cards' });
    await expect(confirm).toBeDisabled();
    await expect(confirm).toBeInViewport({ ratio: 1 });
  }
  await expect(g.getByText('9♠', { exact: true })).toHaveCount(0);
  await expect(h.getByText('Q♠', { exact: true })).toHaveCount(0);
  await tap(g, 'Edit cards', 'Remove J of spades', '8 of spades', 'Confirm cards');
  await tap(h, 'Edit cards', '10 of spades', 'Confirm cards');
  await expect(h.getByRole('button', { name: 'Review awards' })).toBeVisible();
});

test('a later public card that conflicts with a private draft requires correction', async ({
  page: h,
  context,
}) => {
  const g = await context.newPage();
  await deal(h, g);
  await tap(g, 'My cards', 'A of spades', 'Q of spades', 'Save my cards');
  await tap(h, 'Call 5');
  await tap(g, 'Check');
  await tap(h, 'Board', 'A of spades', 'K of spades', 'J of spades', 'Save flop');
  await expect(g.getByText('A♠', { exact: true })).toBeVisible();
  await tap(g, 'My cards');
  await expect(g.getByRole('button', { name: 'Save my cards' })).toBeDisabled();
  await tap(
    g,
    'Remove A of spades',
    '10 of spades',
    'Save my cards',
    'My cards',
    'Clear',
    'Forget my cards',
    'My cards',
  );
  await expect(g.getByRole('button', { name: 'Save my cards' })).toBeDisabled();
});

async function simulateFlop(h: Page) {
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
        ctx.save();
        ctx.translate(544, 345);
        ctx.rotate(-0.2);
        ctx.drawImage(image, -480, -226, 960, 452);
        ctx.restore();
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
}
test('the live camera reads a simulated landscape flop before confirmation', async ({
  page: h,
  context,
}) => {
  test.setTimeout(90000);
  const g = await context.newPage();
  await flop(h, g);
  await simulateFlop(h);
  await tap(h, 'Board', 'Scan', 'Use camera', 'Take photo');
  await expect(h.getByRole('button', { name: 'Add 3 cards' })).toBeVisible();
  await expect(g.getByText('A♠', { exact: true })).toHaveCount(0);
  await tap(h, 'Add 3 cards', 'Save flop');
  for (const name of ['A♠', 'K♠', 'J♠'])
    await expect(g.getByText(name, { exact: true })).toBeVisible();
});

test('scanner test handles a fan and a public row without creating a game', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto('/');
  await tap(page, 'Settings', 'Data', 'Test card scanner', 'Hole cards · 2');
  const { jpeg } = await fanPhoto(page, ['Ac', 'As'], 2, 30, 'printed', 730);
  const chooser = page.waitForEvent('filechooser');
  await tap(page, 'Choose photo');
  await (
    await chooser
  ).setFiles({ name: 'pair.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') });
  for (const card of ['A of spades', 'A of clubs'])
    await expect(page.getByLabel(card, { exact: true })).toBeVisible();
  await tap(page, 'Correct');
  await expect(page.getByText('1 correct · 0 missed')).toBeVisible();
  await tap(page, 'Incorrect');
  await expect(page.getByText('0 correct · 1 missed')).toBeVisible();
  await tap(page, 'Flop · 3');
  await scan(page, three);
  await expect(page.getByText('Latest scan · 3/3 read')).toBeVisible();
  await tap(page, 'Correct', 'Scan again', 'Cancel');
  await expect(page.getByText('1 correct · 1 missed')).toBeVisible();
  await tap(page, 'Back', 'Test card scanner');
  await expect(page.getByText('0 correct · 0 missed')).toBeVisible();
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some(
        (k) => k.startsWith('feltline.game.') || k.startsWith('feltline.personal.'),
      ),
    ),
  ).toBe(false);
});

test('scanner diagnostics can capture using the live camera and count a failed read locally', async ({
  page,
}) => {
  await page.goto('/');
  await tap(page, 'Settings', 'Data', 'Test card scanner', 'Flop · 3');
  await simulateFlop(page);
  await tap(page, 'Use camera', 'Take photo');
  await expect(page.getByText('Latest scan · 3/3 read')).toBeVisible();
  await tap(page, 'Correct', 'Hole cards · 2');
  const empty = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 420;
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  const file = page.waitForEvent('filechooser');
  await tap(page, 'Choose photo');
  await (
    await file
  ).setFiles({ name: 'blank.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(empty, 'base64') });
  await expect(page.getByText(/Fan the cards so one complete/)).toBeVisible();
  await tap(page, 'Cancel');
  await expect(page.getByText('1 correct · 1 missed')).toBeVisible();
  await tap(page, 'Reset');
  await expect(page.getByText('0 correct · 0 missed')).toBeVisible();
  await expect(page.getByText('Check your deck')).toBeVisible();
});
