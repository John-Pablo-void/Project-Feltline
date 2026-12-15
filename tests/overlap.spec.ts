import { test, expect } from '@playwright/test';
import { fanPhoto } from '../scripts/fan-deck';
import { readPhoto } from '../src/engine/card-photo';

test('a fan can expose only one index of the rear card, including a black diamond, two aces and sideways cards', async ({
  page,
}) => {
  for (const [ids, angle, spread, style, size] of [
    [['7d', '2s'], 0, 28, 'mono', 650],
    [['Ac', 'As'], 0, 31, 'serif', 840],
    [['2s', '4c'], 90, 29, 'printed', 350],
    [['Ac', 'As'], 2, 30, 'printed', 730],
    [['Td', 'Qs'], 160, 22, 'printed', 540],
    [['Ks', '9c'], 240, 26, 'sans', 720],
    [['Ts', 'Jh'], 43, 19, 'sans', 500],
    [['4s', 'Qh'], 220, 24, 'printed', 670],
  ] as const) {
    const { image } = await fanPhoto(
      page,
      [...ids],
      angle,
      spread,
      style,
      size,
      83,
      style === 'mono' ? '#ffffff' : '#999',
    );
    const result = readPhoto(image, 2);
    expect(result.cards.slice().sort(), ids.join(' ')).toEqual([...ids].sort());
    expect(result.single).toContain(result.cards.indexOf(ids[0]));
  }
});

test('one visible card, two copies and a third visible index cannot become a valid pair', async ({
  page,
}) => {
  for (const ids of [['Ks'], ['Kd', 'Kd'], ['4c', 'Ah', '7h']]) {
    const { image } = await fanPhoto(page, ids, 18, 16, 'sans');
    expect(() => readPhoto(image, 2)).toThrow();
  }
  // A tiny broken spade tip can look like a club. Ask for a clearer shot.
  const tiny = await fanPhoto(page, ['2s', '4c'], -90, 26, 'sans', 350, 83, '#999');
  expect(() => readPhoto(tiny.image, 2)).toThrow();
  // The back card is completely covered except for an unmarked strip.
  const { image } = await fanPhoto(page, ['As', 'Jc'], 33, 0, 'sans', 660, 0);
  expect(() => readPhoto(image, 2)).toThrow();
});
