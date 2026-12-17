import { test, expect, type Page } from '@playwright/test';

function button(p: Page, name: string) {
  return p.getByRole('button', { name, exact: true }).filter({ visible: true }).last();
}
async function tap(p: Page, ...names: string[]) {
  await p.bringToFront();
  for (const name of names) await button(p, name).click();
}
const setup = ['Next · Seats', 'Next · Blinds', 'Start game'];
const runout = [
  'Reveal Flop · 3 on board',
  'Reveal Turn · 4 on board',
  'Reveal River · 5 on board',
  'Showdown',
];
const values = (page: Page, prefix: string) =>
  page.evaluate(
    (prefix) =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith(prefix))
        .map((k) => JSON.parse(localStorage[k])),
    prefix,
  );
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
});

test('one phone can create, switch and clear profiles, then link another seat after a hand', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await tap(page, 'New Game');
  const pick = page.getByRole('button', { name: 'Profile', exact: true });
  await expect(pick).toHaveCount(2);
  await pick.first().click();
  await tap(page, 'New profile');
  await page.getByLabel('Profile name').fill('Nora');
  await tap(page, 'Save profile');
  const selected = page.getByRole('button', { name: /Nora.*Change profile/ });
  await expect(selected).toBeVisible();
  await pick.click();
  await expect(page.getByRole('button', { name: /Nora.*At table/ })).toBeDisabled();
  await tap(page, 'Cancel');
  await selected.click();
  await tap(page, 'Play as guest');
  await expect(pick).toHaveCount(2);
  await pick.first().click();
  await page.getByRole('button', { name: /♠\s+Nora/ }).click();
  await tap(page, 'Down 1', ...setup, 'Fold');
  await expect
    .poll(async () => (await values(page, 'feltline.personal.')).map((x) => x.player.name))
    .toEqual(['Nora']);
  await tap(page, 'Seat 1 · Player 2', 'Link profile', 'New profile');
  await page.getByLabel('Profile name').fill('Ivy');
  await tap(page, 'Save profile', 'Link results');
  await expect(page.getByText(/Linked profile · Ivy/)).toBeVisible();
  await expect.poll(async () => (await values(page, 'feltline.personal.')).length).toBe(2);
  const [game] = await values(page, 'feltline.game.');
  expect(game.setup.players.map((m: { name: string }) => m.name)).toEqual(['Player 2', 'Nora']);
  expect(JSON.stringify(game)).not.toContain('profile');
  await tap(page, 'Close', 'Menu', 'Save and exit', 'Continue', 'Seat 1 · Player 2');
  await expect(page.getByText(/Linked profile · Ivy/)).toBeVisible();
});

test('finish holds the champion screen, supports replay and starts an independent rematch', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await tap(page, 'New Game');
  await page.getByLabel('Name 1').fill('Blair');
  await page.getByLabel('Name 2').fill('Ivy');
  await tap(
    page,
    ...setup,
    'All-in',
    'Call 990',
    ...runout,
    'Blair',
    'Review awards',
    'Distribute',
    'Finish game',
  );
  await expect(page.getByText('Game complete', { exact: true })).toBeVisible();
  await expect(page.getByText('2000 chips', { exact: true })).toBeVisible();
  await expect(page.getByText('-1000 net', { exact: true })).toBeVisible();
  for (const name of ['Rematch', 'Main menu', 'Replay last hand', 'Share results'])
    await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  await tap(page, 'Awards');
  await expect(page.getByText('Biggest Pot')).toBeVisible();
  await tap(page, 'Replay last hand');
  await expect(page.getByText('Replay · #1')).toBeVisible();
  await tap(page, 'Back', 'Back', 'Finish game', 'Rematch');
  await expect(page.getByLabel('Name 1')).toHaveValue('Blair');
  await expect(page.getByLabel('Name 2')).toHaveValue('Ivy');
  await tap(page, ...setup);
  await expect(button(page, 'Call 5')).toBeVisible();
  const games = await values(page, 'feltline.game.');
  expect(games).toHaveLength(2);
  expect(games.filter((g) => g.events.length === 0)).toHaveLength(1);
});

test('host and guest can review a completed game without revealing other players’ records', async ({
  page: h,
  context,
}) => {
  const g = await context.newPage();
  await tap(h, 'Multi-phone', 'Host room');
  await h.getByLabel('Your name').fill('Blair');
  await tap(h, 'Open room');
  const code = (await h.getByTestId('room-code').textContent())!;
  await g.goto('/');
  await tap(g, 'Multi-phone', 'Join room');
  await g.getByLabel('Your name').fill('Ivy');
  await g.getByLabel('Room code').fill(code);
  await tap(g, 'Connect');
  await tap(h, 'Start game', 'All-in');
  await tap(g, 'Call 990');
  await tap(h, ...runout, 'Blair', 'Review awards', 'Distribute', 'Finish game');
  await expect(h.getByText('2000 chips', { exact: true })).toBeVisible();
  await tap(g, 'View results');
  await expect(g.getByText('Your results')).toBeVisible();
  await expect(button(g, 'Share results')).toHaveCount(0);
  await expect(button(g, 'Replay last hand')).toHaveCount(0);
  await tap(h, 'Main menu');
  await expect(h).toHaveURL(/\/$/);
  await expect(g.getByText('Game complete', { exact: true })).toBeVisible();
  await tap(g, 'Main menu');
  await expect(g).toHaveURL(/\/$/);
});
