import { test, expect, type Page } from '@playwright/test';
function tap(page: Page) {
  return (name: string) => page.getByRole('button', { name, exact: true }).last().click();
}
async function record(page: Page) {
  return page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('feltline.game.'))!)!,
    ),
  );
}
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (err) => {
    throw err;
  });
  await page.goto('/');
  await expect(page.getByText('FELTLINE', { exact: true })).toBeVisible();
});
test('keypad, actual chip flight, resume and redo after restart, rename, export and delete', async ({
  page,
}) => {
  const press = tap(page);
  await press('New Game');
  await page.getByLabel('Name 4').fill('Rae');
  await press('Start game');
  await press('Raise');
  await press('Raise by');
  await press('5');
  await expect(page.getByText('Below minimum')).toBeVisible();
  await expect(page.getByLabel('Confirm', { exact: true })).toBeDisabled();
  await press('Clear');
  await press('1');
  await press('0');
  await press('Backspace');
  await press('5');
  await expect(page.getByText('Legal · total 25')).toBeVisible();
  await press('Confirm');
  await expect(page.getByTestId('transfer')).toBeAttached();
  await press('Call 25');
  await press('Undo');
  await press('Menu');
  await press('Save and exit');
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await press('Saved Games');
  await press('Rename');
  await page.getByLabel('Table name').fill('Friday');
  await press('Save name');
  await press('Resume');
  await press('Redo');
  await expect(page.getByText('Pot 65', { exact: true })).toBeVisible();
  await press('Seat 4 · Rae');
  await expect(page.getByText(/Balance 975/)).toBeVisible();
  await press('Close');
  await press('Menu');
  await press('History');
  const download = page.waitForEvent('download');
  await press('Export');
  expect((await download).suggestedFilename()).toMatch(/feltline.*txt/);
  await press('Back');
  await press('Menu');
  await press('Main menu');
  await press('Saved Games');
  await press('Delete');
  await press('Cancel');
  await press('Delete');
  await press('Delete forever');
  await expect(page.getByText(/No saved tables/)).toBeVisible();
});
test('drag swaps only visual positions during setup and play', async ({ page }) => {
  const press = tap(page);
  await press('New Game');
  await press('Seating');
  async function drag(from: string, to: string) {
    const a = await page.getByLabel(from, { exact: true }).boundingBox(),
      b = await page.getByLabel(to, { exact: true }).boundingBox();
    await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2);
    await page.mouse.down();
    await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2, { steps: 15 });
    await page.mouse.up();
  }
  await drag('Seat 1 · Player 1', 'Seat 2 · Player 2');
  await expect(page.getByLabel('Seat 1 · Player 2')).toBeVisible();
  await press('Start game');
  expect((await record(page)).setup.seats).toEqual([1, 0, 2, 3]);
  await drag('Seat 4 · Player 4', 'Seat 2 · Player 1');
  await expect(page.getByLabel('Seat 2 · Player 4')).toContainText('TURN');
  await press('Call 10');
  await expect(page.getByLabel('Seat 4 · Player 1')).toContainText('TURN');
});
test('heads-up all-in runout, tie, rankings, confirmation and reversible award', async ({
  page,
}) => {
  const press = tap(page);
  await press('New Game');
  await press('Remove last');
  await press('Remove last');
  await press('Start game');
  for (const v of [
    'All-in',
    'Call 990',
    'Reveal Flop · 3 on board',
    'Reveal Turn · 4 on board',
    'Reveal River · 5 on board',
    'Showdown',
    'Player 1',
    'Straight',
    'Player 2',
    'Straight',
    'Review awards',
  ])
    await press(v);
  await expect(page.getByText(/Main · Player 2 \+1000, Player 1 \+1000/)).toBeVisible();
  await press('Cancel');
  await press('Review awards');
  await press('Distribute');
  await press('Next hand');
  await press('Undo');
  await press('Undo');
  await expect(page.getByText('Player 1 +1000 Straight')).toBeVisible();
  await press('Redo');
  await expect(page.getByText('Next hand')).toBeVisible();
});
test('theme persistence, rule search and hidden entry', async ({ page }) => {
  const press = tap(page);
  await press('Rulebook');
  await page.getByLabel('Search rules and rankings').fill('remainder');
  await expect(page.getByText('Showdown and ties')).toBeVisible();
  await press('Back');
  await press('Settings');
  await press('Appearance');
  for (const theme of ['Dark', 'Light', 'Casino', 'Mirage']) await press(theme);
  await press('Back');
  await press('Interface');
  await page.getByTestId('Rulebook button').locator('..').click();
  await page.goto('/');
  await expect(page.getByText('New Game')).toBeVisible();
  await expect(page.getByText('Rulebook')).toHaveCount(0);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('feltline.settings')!).values.theme),
  ).toBe('Mirage');
});
for (const [width, height, cutout] of [
  [568, 320, 0],
  [740, 360, 32],
  [932, 430, 54],
  [1280, 720, 0],
]) {
  test('ten seats fit ' + width + '×' + height, async ({ page }) => {
    await page.setViewportSize({ width, height });
    if (cutout)
      await page.addStyleTag({
        content: 'body {padding: 0 ' + cutout + 'px 16px !important; box-sizing:border-box}',
      });
    const press = tap(page);
    await press('New Game');
    for (let i = 4; i < 10; i++) await press('Add player');
    await press('Start game');
    await expect(page.getByLabel('Seat 10 · Player 10')).toBeVisible();
    const boxes = await page
      .locator('[aria-label^="Seat "], [aria-label="Pot details"], [aria-label="Call 10"]')
      .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()));
    expect(boxes.length).toBe(12);
    for (const [i, b] of boxes.entries()) {
      expect(b.left).toBeGreaterThanOrEqual(cutout - 1);
      expect(b.right).toBeLessThanOrEqual(width - cutout + 1);
      expect(b.bottom).toBeLessThanOrEqual(height);
      expect(b.top).toBeGreaterThanOrEqual(0);
      for (const c of boxes.slice(i + 1))
        expect(
          Math.min(b.right, c.right) - Math.max(b.left, c.left) < 1 ||
            Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top) < 1,
        ).toBeTruthy();
    }
    await press('Raise');
    await expect(page.getByLabel('Confirm', { exact: true })).toBeInViewport();
    await press('Cancel');
  });
}
test('separate side-pot winners after a fold-through hand', async ({ page }) => {
  const press = tap(page);
  for (const label of [
    'New Game',
    'Remove last',
    'Start game',
    'Fold',
    'Fold',
    'Next hand',
    'All-in',
    'All-in',
    'Call 990',
    'Reveal Flop · 3 on board',
    'Reveal Turn · 4 on board',
    'Reveal River · 5 on board',
    'Showdown',
  ])
    await press(label);
  await expect(page.getByText(/Main pot · 2985/i)).toBeVisible();
  await expect(page.getByText(/Side 1 pot · 10/i)).toBeVisible();
  await press('Player 2');
  await press('Player 3');
  await press('Review awards');
  await expect(page.getByText('Main · Player 2 +2985')).toBeVisible();
  await expect(page.getByText('Side 1 · Player 3 +10')).toBeVisible();
  await press('Distribute');
  await expect(page.getByText('Next hand')).toBeVisible();
  await press('Next hand');
  await expect(page.getByLabel('Seat 1 · Player 1')).toContainText('OUT');
});
test('colour, order, blind settings, offline handoff and confirmed action', async ({ page }) => {
  const press = tap(page);
  for (const label of ['Settings', 'Players']) await press(label);
  for (const label of ['Pass device between turns', 'Confirm betting actions'])
    await page.getByTestId(label).locator('..').click();
  for (const label of [
    'Back',
    'Back',
    'New Game',
    'Colour 1',
    '#e69f00',
    'Use colour',
    'Down 1',
    'Blinds',
    'Fixed',
  ])
    await press(label);
  await page.getByLabel('Hands per level').fill('2');
  await press('Start game');
  await expect(page.getByText('Ready')).toBeVisible();
  await page.context().setOffline(true);
  await press('Ready');
  await press('Fold');
  await press('Cancel');
  expect((await record(page)).cursor).toBe(0);
  await press('Fold');
  await press('Proceed');
  await expect(page.getByText('Ready')).toBeVisible();
  const game = await record(page);
  expect(game.setup.rules.every).toBe(2);
  expect(game.setup.players[1]).toEqual({ name: 'Player 1', color: '#e69f00' });
  expect(game.cursor).toBe(1);
});
test('failed save keeps the previous turn and branch until a successful retry', async ({
  page,
}) => {
  const press = tap(page);
  await press('New Game');
  await press('Start game');
  await press('Call 10');
  await press('Undo');
  const before = await record(page);
  await press('Fold');
  await expect(page.getByText('This replaces 1 undone actions.')).toBeVisible();
  await press('Cancel');
  expect(await record(page)).toEqual(before);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (!key.startsWith('feltline.game.')) return original.call(this, key, value);
      Storage.prototype.setItem = original;
      throw new DOMException('Storage full', 'QuotaExceededError');
    };
  });
  await press('Redo');
  await expect(page.getByText(/Storage full/)).toBeVisible();
  await press('Dismiss');
  await expect(page.getByLabel('Seat 4 · Player 4')).toContainText('TURN');
  expect(await record(page)).toEqual(before);
  await press('Redo');
  await expect(page.getByLabel('Seat 1 · Player 1')).toContainText('TURN');
  expect((await record(page)).cursor).toBe(1);
});
test('accessibility options survive reload and reduced motion skips chip flight', async ({
  page,
}) => {
  const press = tap(page);
  await press('Settings');
  await press('Accessibility');
  for (const label of [
    'High contrast',
    'Larger text',
    'Reduced motion',
    'Numbered indicators and accessible palette',
  ])
    await page.getByTestId(label).locator('..').click();
  await page.goto('/');
  await press('New Game');
  await press('Start game');
  const seat = page.getByLabel('Seat 2 · Player 2');
  await expect(seat.getByText('2', { exact: true })).toBeVisible();
  await press('Call 10');
  await expect(page.getByTestId('transfer')).toHaveCount(0);
  await expect(page.getByText('Pot 25', { exact: true })).toBeVisible();
  await press('Menu');
  await press('Settings');
  await press('Data');
  await press('Reset settings');
  await press('Reset');
  await press('Back');
  await press('Back');
  await expect(seat.getByText('2', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Pot 25', { exact: true })).toBeVisible();
});
