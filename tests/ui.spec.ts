import { test, expect, type Page } from '@playwright/test';
function tap(page: Page) {
  return (name: string) => page.getByRole('button', { name, exact: true }).last().click();
}
async function roster(page: Page, n = 4) {
  const press = tap(page);
  await press('New Game');
  for (let i = 2; i < n; i++) await press('Add player');
}
async function startTable(page: Page) {
  const press = tap(page);
  await press('Next · Seats');
  await press('Next · Blinds');
  await press('Start game');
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
  await roster(page);
  await page.getByLabel('Name 4').fill('Rae');
  await startTable(page);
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
test('heads-up players can drag or tap to use top and bottom, then move during play', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const press = tap(page);
  await press('Settings');
  await press('Interface');
  await page.getByTestId('Face the active player').locator('..').click();
  await press('Back');
  await press('Back');
  await roster(page, 2);
  await press('Next · Seats');
  const seat = page.getByLabel('Seat 1 · Player 1');
  const top = page.getByTestId('empty-Top');
  await expect(top).toBeInViewport();
  const a = (await seat.boundingBox())!,
    b = (await top.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 });
  await page.mouse.up();
  await expect(top).toHaveCount(0);
  await press('Seat 2 · Player 2');
  await press('Bottom');
  await expect(page.getByTestId('empty-Bottom')).toHaveCount(0);
  await press('Next · Blinds');
  await press('Start game');
  await expectFacing(page, 180, 2);
  expect((await record(page)).setup.sides).toEqual([0, 2]);
  const pot = (await page.getByLabel('Pot details').boundingBox())!;
  const above = (await seat.boundingBox())!;
  const below = (await page.getByLabel('Seat 2 · Player 2').boundingBox())!;
  expect(above.y + above.height).toBeLessThanOrEqual(pot.y + 1);
  expect(below.y).toBeGreaterThanOrEqual(pot.y + pot.height - 1);
  await press('Call 5');
  await expectFacing(page, 0, 2);
  await press('Seat 2 · Player 2');
  await press('Left');
  await expectFacing(page, 90, 2);
  await press('Undo');
  await expectFacing(page, 0, 2);
  await press('Redo');
  await page.goto('/');
  await press('Saved Games');
  await press('Resume');
  await expectFacing(page, 90, 2);
  await expect(page.getByLabel('Seat 2 · Player 2')).toContainText('TURN');
});
test('three seats follow the new clockwise order when a player moves into the gap', async ({
  page,
}) => {
  const press = tap(page);
  await roster(page, 3);
  for (const name of ['Next · Seats', 'Seat 1 · Player 1', 'Bottom', 'Next · Blinds', 'Start game'])
    await press(name);
  await expect(page.getByLabel('Seat 2 · Player 1')).toContainText('TURN');
  const { setup } = await record(page);
  expect(setup.sides).toEqual([1, 2, 3]);
  expect(setup.players.map((p: { name: string }) => p.name)).toEqual([
    'Player 2',
    'Player 1',
    'Player 3',
  ]);
  await press('Call 10');
  await expect(page.getByLabel('Seat 3 · Player 3')).toContainText('TURN');
});
test('setup seats define clockwise action while live seat changes preserve the order', async ({
  page,
}) => {
  const press = tap(page);
  await roster(page);
  await press('Next · Seats');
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
  await press('Next · Blinds');
  await press('Start game');
  const setup = (await record(page)).setup;
  expect(setup.seats).toEqual([0, 1, 2, 3]);
  expect(setup.players[0].name).toBe('Player 2');
  await expect(page.getByLabel('Seat 2 · Player 1')).toContainText('SB');
  await drag('Seat 4 · Player 4', 'Seat 2 · Player 1');
  await expect(page.getByLabel('Seat 2 · Player 4')).toContainText('TURN');
  await press('Call 10');
  await expect(page.getByLabel('Seat 1 · Player 2')).toContainText('TURN');
  await press('Call 10');
  await expect(page.getByLabel('Seat 4 · Player 1')).toContainText('TURN');
});
test('heads-up all-in runout, tie, rankings, confirmation and reversible award', async ({
  page,
}) => {
  const press = tap(page);
  await roster(page, 2);
  await expect(page.getByLabel('Name 3')).toHaveCount(0);
  await startTable(page);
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
    await roster(page, 10);
    await startTable(page);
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
    'Add player',
    'Next · Seats',
    'Next · Blinds',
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
test('colour, order, blind settings, offline play and confirmed action', async ({ page }) => {
  const press = tap(page);
  for (const label of ['Settings', 'Players']) await press(label);
  await page.getByTestId('Confirm betting actions').locator('..').click();
  for (const label of [
    'Back',
    'Back',
    'New Game',
    'Add player',
    'Add player',
    'Colour 1',
    '#e69f00',
    'Use colour',
    'Down 1',
    'Next · Seats',
    'Next · Blinds',
    'Fixed',
  ])
    await press(label);
  await page.getByLabel('Hands per level').fill('2');
  await press('Start game');
  await expect(page.getByLabel('Seat 4 · Player 4')).toContainText('TURN');
  await page.context().setOffline(true);
  await press('Fold');
  await press('Cancel');
  expect((await record(page)).cursor).toBe(0);
  await press('Fold');
  await press('Proceed');
  await expect(page.getByLabel('Seat 1 · Player 2')).toContainText('TURN');
  const game = await record(page);
  expect(game.setup.rules.every).toBe(2);
  expect(game.setup.players[1]).toEqual({ name: 'Player 1', color: '#e69f00' });
  expect(game.cursor).toBe(1);
});
test('failed save keeps the previous turn and branch until a successful retry', async ({
  page,
}) => {
  const press = tap(page);
  await roster(page);
  await startTable(page);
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
  await roster(page);
  await startTable(page);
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
test('stack suggestions fill real values, can be overridden and persist across steps', async ({
  page,
}) => {
  const press = tap(page);
  await roster(page, 2);
  await expect(page.getByRole('button', { name: 'Start game' })).toHaveCount(0);
  await press('Next · Seats');
  await press('Next · Blinds');
  await page.getByLabel('Starting chips', { exact: true }).fill('5000');
  await expect(page.getByLabel('Small blind', { exact: true })).toHaveValue('25');
  await expect(page.getByLabel('Big blind', { exact: true })).toHaveValue('50');
  await expect(page.getByLabel('Min bet', { exact: true })).toHaveValue('50');
  await page.getByLabel('Min bet', { exact: true }).fill('20');
  await expect(page.getByLabel('Start game', { exact: true })).toBeDisabled();
  await press('Use suggested');
  await page.getByLabel('Min bet', { exact: true }).fill('75');
  await press('Back');
  await press('Next · Blinds');
  await press('Start game');
  expect((await record(page)).setup.rules).toMatchObject({
    stack: 5000,
    small: 25,
    big: 50,
    open: 75,
  });
  await expect(page.getByText('Pot 75', { exact: true })).toBeVisible();
});
test('light theme, table menu, all-in, hand guide and the 30-chip royal flush from hand 2', async ({
  page,
}) => {
  const press = tap(page);
  for (const name of ['Settings', 'Appearance', 'Light', 'Back', 'Back']) await press(name);
  await roster(page);
  await startTable(page);
  await press('Menu');
  const menu = page.getByTestId('table-menu');
  await expect(menu).toBeVisible();
  const bounds = await menu.boundingBox();
  expect(bounds!.width).toBeGreaterThan(155);
  expect(bounds!.width).toBeLessThan(235);
  const items = await Promise.all(
    ['Settings', 'Rulebook', 'History', 'Save and exit', 'Main menu', 'Resume'].map((v) =>
      page.getByRole('button', { name: v, exact: true }).last().boundingBox(),
    ),
  );
  for (let i = 1; i < items.length; i++) {
    expect(items[i]!.y).toBeGreaterThan(items[i - 1]!.y);
    expect(Math.abs(items[i]!.x - items[0]!.x)).toBeLessThan(6);
  }
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(page.getByRole('button', { name: 'Main menu', exact: true }).last()).toBeInViewport({
    ratio: 0.99,
  });
  await expect(page.getByRole('button', { name: 'Resume', exact: true }).last()).toBeInViewport({
    ratio: 0.99,
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await press('Resume');
  for (const name of ['Fold', 'Fold', 'All-in']) await press(name);
  await expect(page.getByTestId('moment-all-in')).toContainText('Player 2');
  for (const name of [
    'Call 990',
    'Reveal Flop · 3 on board',
    'Reveal Turn · 4 on board',
    'Reveal River · 5 on board',
    'Showdown',
    'Player 2',
    'Review awards',
    'Distribute',
  ])
    await press(name);
  await expect(page.getByTestId('moment-win')).toContainText('Player 2 won!');
  await press('Next hand');
  await expect(page.getByTestId('moment-deal')).toContainText('Hand 2');
  await press('Call 10');
  await press('Call 5');
  for (let i = 0; i < 10; i++) await press('Check');
  await press('Player 1');
  await press('Full House');
  await press('Player 2');
  await expect(page.getByLabel('Review awards', { exact: true })).toBeDisabled();
  await press('Straight');
  await press('Player 4');
  await press('Royal Flush');
  await expect(page.getByText('Player 4 +30 Royal Flush')).toBeVisible();
  await expect(page.getByText(/Three of a kind plus a pair/)).toHaveCount(0);
  await press('Hand guide');
  await expect(page.getByText('Comparing hands')).toBeVisible();
  await expect(page.getByText(/A, K, Q, J, 10 of one suit/)).toBeVisible();
  await press('Back');
  await press('Review awards');
  await expect(page.getByText('Main · Player 4 +30', { exact: true })).toBeVisible();
  await press('Distribute');
  await expect(page.getByTestId('moment-win')).toContainText('Player 4 won!');
  await page.waitForTimeout(3200);
  await expect(page.getByTestId('moment-win')).toBeVisible();
  await expect(page.getByText('Next hand')).toBeVisible();
  await expect(page.getByTestId('moment-win')).toContainText('+30 chips · Royal Flush');
  await expect(page.getByTestId('net-3')).toHaveText('+20');
  await expect(page.getByTestId('net-0')).toHaveText('-10');
  await expect(page.getByTestId('net-1')).toHaveText('-10');
  await expect(page.getByText('View summary')).toHaveCount(0);
  await expect(page.getByText('1020', { exact: true })).toBeVisible();
  await expect(page.getByText('1990', { exact: true })).toBeVisible();
});
test('compact menus fit all theme switches and chapters, including the hand guide', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const press = tap(page);
  const visibleChoice = async (name: string) => {
    const button = page.getByRole('button', { name, exact: true });
    await expect(button).toBeInViewport({ ratio: 0.98 });
    return button;
  };
  await press('Settings');
  await visibleChoice('Data');
  for (const name of ['Dark', 'Light', 'Casino', 'Mirage']) {
    const button = await visibleChoice(name);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(() =>
        page.evaluate(() => JSON.parse(localStorage.getItem('feltline.settings')!).values.theme),
      )
      .toBe(name);
  }
  await press('Back');
  await press('Rulebook');
  for (const name of [
    'Getting started',
    'Hand stages',
    'Betting',
    'Pots & ties',
    'Poker variants',
    'Glossary',
    'Hand rankings',
  ])
    await visibleChoice(name);
  await press('Hand rankings');
  await expect(page.getByText('Comparing hands')).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Search rules and rankings' })
    .filter({ visible: true })
    .fill('full house');
  await expect(page.getByText('4. Full House', { exact: true })).toBeVisible();
  for (const card of [
    'K of diamonds',
    'K of hearts',
    'K of spades',
    '8 of diamonds',
    '8 of spades',
  ]) {
    await expect(page.getByLabel(card, { exact: true })).toBeVisible();
  }
});
test('switching player cards selects the right profile for editing', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const press = tap(page);
  await press('Profiles');
  for (const name of ['Nora', 'Alex']) {
    await press('New profile');
    await page.getByLabel('Profile name').fill(name);
    await press('Save profile');
  }
  await page.getByRole('button', { name: /Nora/ }).click();
  await press('Edit');
  await expect(page.getByLabel('Profile name')).toHaveValue('Nora');
  await page.getByLabel('Profile name').fill('Nora Lee');
  await press('Save profile');
  await expect(page.getByRole('button', { name: /Nora Lee/ })).toBeVisible();
  await page.getByRole('button', { name: /Alex/ }).click();
  await expect(page.getByText('Alex', { exact: true })).toBeVisible();
});
test('rulebook chapters and topic search', async ({ page }) => {
  const press = tap(page);
  await press('Rulebook');
  await press('Pots & ties');
  await expect(page.getByText('Showdown and ties')).toBeVisible();
  await press('Back');
  await press('Hand rankings');
  await expect(page.getByText('Comparing hands')).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Search rules and rankings' })
    .filter({ visible: true })
    .fill('royal');
  await expect(page.getByText('2. Straight Flush', { exact: true })).toHaveCount(0);
  await expect(page.getByText('1. Royal Flush')).toBeVisible();
});

async function expectFacing(page: Page, degrees: number, seats: number, enabled = true) {
  const elements = page.locator(
    '[data-testid^="seat-text-"], [data-testid="pot-text"], [data-testid="action-label"], [data-testid="actor-label"]',
  );
  await expect(page.getByTestId('action-label')).toHaveCount(enabled ? 4 : 0);
  await expect(page.getByTestId('actor-label')).toHaveCount(enabled ? 1 : 0);
  const count = seats + 1 + (enabled ? 5 : 0);
  await expect(elements).toHaveCount(count);
  await expect
    .poll(() =>
      elements.evaluateAll((nodes) =>
        nodes.map((n) => {
          const m = new DOMMatrix(getComputedStyle(n).transform);
          return (Math.round(((Math.atan2(m.b, m.a) * 180) / Math.PI + 360) * 10) / 10) % 360;
        }),
      ),
    )
    .toEqual(Array(count).fill((degrees + 360) % 360));
}

test('seat-facing text is opt-in and follows turns, live moves, undo and resume', async ({
  page,
}) => {
  const press = tap(page);
  await roster(page);
  await startTable(page);
  await expectFacing(page, 0, 4, false);
  for (const name of ['Menu', 'Settings', 'Interface']) await press(name);
  await page.getByTestId('Face the active player').locator('..').click();
  await press('Back');
  await press('Back');
  await expectFacing(page, 90, 4);
  await press('Call 10');
  await expectFacing(page, 180, 4);
  await press('Call 10');
  await expectFacing(page, -90, 4);
  await press('Call 5');
  await expectFacing(page, 0, 4);
  await press('Check');
  await expectFacing(page, -90, 4);
  const a = await page.getByLabel('Seat 2 · Player 2').boundingBox();
  const b = await page.getByLabel('Seat 1 · Player 1').boundingBox();
  await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2);
  await page.mouse.down();
  await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByLabel('Seat 1 · Player 2')).toContainText('TURN');
  await expectFacing(page, 180, 4);
  await press('Undo');
  await expectFacing(page, -90, 4);
  await page.goto('/');
  await press('Saved Games');
  await press('Resume');
  await expectFacing(page, -90, 4);
  for (const name of ['Menu', 'Settings', 'Interface']) await press(name);
  await page.getByTestId('Face the active player').locator('..').click();
  await press('Back');
  await press('Back');
  await expectFacing(page, 0, 4, false);
});
test('action icons, chip piles, exact pot and diagonal text fit a small ten-seat table', async ({
  page,
}) => {
  const press = tap(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await press('Settings');
  await press('Interface');
  await page.getByTestId('Face the active player').locator('..').click();
  await press('Back');
  await press('Back');
  await roster(page, 10);
  await startTable(page);
  await expectFacing(page, 217.5, 10);
  for (const name of ['Fold', 'Call 10', 'Raise', 'All-in']) {
    const button = page.getByRole('button', { name, exact: true });
    await expect(button.locator('svg')).toHaveCount(1);
    expect(
      await button
        .getByText(name, { exact: true })
        .evaluate((el) => el.clientWidth >= el.scrollWidth - 1),
    ).toBeTruthy();
  }
  const chips = page.getByTestId('pot-chips').locator('svg g');
  const before = await chips.count();
  expect(before).toBeGreaterThan(1);
  await expect(page.getByText('Pot 15', { exact: true })).toBeVisible();
  await press('Call 10');
  await expectFacing(page, -90, 10);
  expect(await chips.count()).toBeGreaterThan(before);
  await press('Pot details');
  await expect(page.getByText(/25 committed/i)).toBeVisible();
  await press('Close');
  await press('Undo');
  await expectFacing(page, 217.5, 10);
  await expect(chips).toHaveCount(before);
});

test('rotated keypad and confirmations stay tappable from a side seat on a small phone', async ({
  page,
}) => {
  const press = tap(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await press('Settings');
  await press('Interface');
  await page.getByTestId('Face the active player').locator('..').click();
  await press('Back');
  await press('Players');
  await page.getByTestId('Confirm betting actions').locator('..').click();
  await press('Back');
  await press('Back');
  await roster(page);
  await startTable(page);
  await expectFacing(page, 90, 4);
  async function dialog(degrees: number) {
    const box = page.getByTestId('oriented-dialog').last();
    await expect(box).toBeInViewport({ ratio: 0.99 });
    const angle = await box.evaluate((el) => {
      const m = new DOMMatrix(getComputedStyle(el).transform);
      return Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI);
    });
    expect((angle + 360) % 360).toBe((degrees + 360) % 360);
  }
  await press('Raise');
  await dialog(90);
  for (const name of ['1', '0', '0', 'Confirm']) await press(name);
  await expect(page.getByText('Raise to 100?')).toBeVisible();
  await dialog(90);
  await press('Proceed');
  await expectFacing(page, 180, 4);
  await press('Call 100');
  await dialog(180);
  await press('Proceed');
  await expectFacing(page, -90, 4);
  await press('Raise');
  await dialog(-90);
  await press('Cancel');
  await press('Call 95');
  await press('Proceed');
  await expectFacing(page, 0, 4);
  await press('Call 90');
  await press('Proceed');
  await expectFacing(page, -90, 4);
  for (const name of ['Check', 'Bet'])
    await expect(
      page.getByRole('button', { name, exact: true }).getByTestId('action-label'),
    ).toBeVisible();
  await press('Bet');
  await dialog(-90);
  await press('Cancel');
  expect((await record(page)).cursor).toBe(4);
});

test('statistics follow settled hands from seat, menu and saved history, including undo', async ({
  page,
}) => {
  const press = tap(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await roster(page, 2);
  await startTable(page);
  await press('Fold');
  await expect(page.getByTestId('moment-win')).toBeVisible();
  await press('Menu');
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  await press('Statistics');
  await expect(page.getByText('Home game · 1 completed hand')).toBeVisible();
  await expect(page.getByTestId('stat-Hands won')).toHaveText('Hands won1');
  await expect(page.getByTestId('stat-Total bet')).toHaveText('Total bet5');
  await expect(page.getByTestId('stat-Win rate')).toHaveText('Win rate100%');
  await expect(page.getByText('1000 → 1005')).toBeVisible();
  await page.getByRole('tab', { name: 'Stats for Player 1' }).click();
  await expect(page.getByTestId('stat-Folds')).toHaveText('Folds1');
  await expect(page.getByText('1000 → 995')).toBeVisible();
  for (const name of ['Back', 'Undo', 'Seat 2 · Player 2', 'Statistics']) await press(name);
  await expect(page.getByText('Home game · 0 completed hands')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Stats for Player 2' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByTestId('stat-Total bet')).toHaveText('Total bet0');
  await expect(page.getByText('Finish a hand to see the stack history.')).toBeVisible();
  for (const name of ['Back', 'Redo', 'Menu', 'Save and exit']) await press(name);
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  for (const name of ['Saved Games', 'History & summaries', 'Statistics']) await press(name);
  await expect(page.getByTestId('stat-Received')).toHaveText('Received10');
  await expect(page.getByText('1000 → 1005')).toBeVisible();
});

test('two phones share a room, only the host controls seating and history, save and reopen mid-turn', async ({
  page: host,
  context,
}) => {
  test.setTimeout(120000);
  const guest = await context.newPage();
  guest.on('pageerror', (err) => {
    throw err;
  });
  await guest.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('feltline.game.')) throw new Error('Guest tried to save');
      write.call(this, key, value);
    };
  });
  const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).last();
  const press = async (p: Page, ...names: string[]) => {
    await p.bringToFront();
    for (const name of names) await button(p, name).click();
  };
  async function swap(p: Page, from: string, to: string) {
    await p.bringToFront();
    const A = await p.getByLabel(from, { exact: true }).boundingBox();
    const B = await p.getByLabel(to, { exact: true }).boundingBox();
    await p.mouse.move(A!.x + A!.width / 2, A!.y + A!.height / 2);
    await p.mouse.down();
    await p.mouse.move(B!.x + B!.width / 2, B!.y + B!.height / 2, { steps: 10 });
    await p.mouse.up();
  }
  await press(host, 'Multi-phone', 'Host room');
  await host.getByLabel('Your name').fill('Joy');
  await host.getByLabel('Starting chips').fill('2000');
  await press(host, 'Open room');
  const code = (await host.getByTestId('room-code').textContent())!;
  await expect(button(host, 'Start game')).toBeDisabled();
  await guest.goto('/');
  await press(guest, 'Multi-phone', 'Join room');
  await guest.getByLabel('Your name').fill('Ari');
  await guest.getByLabel('Room code').fill(code);
  await press(guest, 'Your colour', '#f8ca4f', 'Use colour', 'Connect');
  await expect(guest.getByLabel('Seat 2 · Ari')).toBeVisible();
  await expect(button(guest, 'Start game')).toHaveCount(0);
  await swap(guest, 'Seat 1 · Joy', 'Seat 2 · Ari');
  await expect(host.getByLabel('Seat 1 · Joy')).toBeVisible();
  await swap(host, 'Seat 1 · Joy', 'Seat 2 · Ari');
  await expect(guest.getByLabel('Seat 1 · Ari')).toBeVisible();
  await press(host, 'Seat 1 · Ari', 'Top', 'Seat 2 · Joy', 'Bottom');
  await expect
    .poll(async () => (await guest.getByLabel('Seat 1 · Ari').boundingBox())?.y)
    .toBeLessThan(110);
  await press(guest, 'Seat 1 · Ari');
  await expect(button(guest, 'Bottom')).toHaveCount(0);
  await press(guest, 'Close');
  await press(host, 'Start game');
  await expect(host.getByText('Ari to act')).toBeVisible();
  expect((await record(host)).setup.sides).toEqual([0, 2]);
  await expect(button(host, 'Fold')).toHaveCount(0);
  await expect(button(guest, 'Undo')).toHaveCount(0);
  await press(guest, 'Menu');
  for (const name of ['Undo', 'Redo', 'One phone', 'History', 'Pause & save'])
    await expect(button(guest, name)).toHaveCount(0);
  await press(guest, 'Resume', 'Raise', '8', '0', 'Confirm');
  await expect(button(host, 'Call 60')).toBeVisible();
  await expect(button(guest, 'Fold')).toHaveCount(0);
  await press(host, 'Undo');
  await expect(button(guest, 'Call 10')).toBeVisible();
  await press(host, 'Redo');
  await expect(button(host, 'Call 60')).toBeVisible();
  const saved = await record(host);
  expect(saved.roomHost).toBe(1);
  expect(saved.setup.players[0]).toEqual({ name: 'Ari', color: '#f8ca4f' });
  await press(host, 'Menu', 'Pause & save');
  await expect(guest.getByText('Room disconnected', { exact: true })).toBeVisible();
  await expect(host).toHaveURL(/\/$/);
  await host.reload();
  await press(host, 'Saved Games', 'Reopen room');
  const next = (await host.getByTestId('room-code').textContent())!;
  expect(next).not.toBe(code);
  await expect(button(host, 'Resume table')).toBeDisabled();
  await press(guest, 'Go back');
  await guest.getByLabel('Room code').fill(next);
  await press(guest, 'Connect');
  await expect(host.getByText('Ari wants to reconnect.')).toBeVisible();
  await press(host, 'Approve', 'Resume table');
  await expect(button(host, 'Call 60')).toBeVisible();
  await expect(guest.getByText('Joy to act')).toBeVisible();
  expect(await record(host)).toEqual(saved);
  await press(host, 'Call 60');
  await expect(button(host, 'Check')).toBeVisible();
  await press(host, 'Check');
  await press(guest, 'Bet', '6', '0', 'Confirm');
  await press(host, 'Fold');
  for (const p of [host, guest]) {
    await expect(p.getByTestId('moment-win')).toContainText('Ari won!');
    await expect(p.getByTestId('net-1')).toHaveText('-80');
    await expect(p.getByTestId('net-0')).toHaveText('+80');
  }
  await expect(button(guest, 'Next hand')).toHaveCount(0);
  await press(host, 'Next hand');
  await expect(guest.getByText('Joy to act')).toBeVisible();
  const atSwitch = await record(host);
  await press(host, 'Menu', 'One phone', 'Continue here');
  await expect(host).toHaveURL(/\/table\?/);
  await expect(button(host, 'Call 10')).toBeVisible();
  expect(await record(host)).toEqual(atSwitch);
  await press(host, 'Call 10', 'Check');
  await expect(host.getByText('#2 · Flop')).toBeVisible();
  await expect(guest.getByText('Room disconnected', { exact: true })).toBeVisible();
});

test('blinds enlarge pre-flop and the winner remains after reopen until an explicit deal', async ({
  page,
}) => {
  const press = tap(page);
  await roster(page, 2);
  await startTable(page);
  const font = (label: string) =>
    page
      .getByText(label, { exact: true })
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const sb = await font('SB'),
    bb = await font('BB');
  await press('Call 5');
  await press('Check');
  expect(await font('SB')).toBeLessThan(sb);
  expect(await font('BB')).toBeLessThan(bb);
  await press('Bet');
  await press('5');
  await press('0');
  await press('Confirm');
  await press('Fold');
  await expect(page.getByTestId('moment-win')).toContainText('+20 chips');
  await expect(page.getByTestId('net-0')).toHaveText('-10');
  await expect(page.getByTestId('net-1')).toHaveText('+10');
  await page.goto('/');
  await press('Saved Games');
  await press('Resume');
  await expect(page.getByTestId('moment-win')).toContainText('Player 2 won!');
  await expect(page.getByText('View summary')).toHaveCount(0);
  await press('Next hand');
  await expect(page.getByText('#2 · Pre-flop')).toBeVisible();
});

test('private card submission, central display, payout, manual fallback and history replay', async ({
  page: h,
  context,
}) => {
  test.setTimeout(150000);
  const g = await context.newPage(),
    tv = await context.newPage();
  const click = async (p: Page, ...names: string[]) => {
    await p.bringToFront();
    for (const n of names) await tap(p)(n);
  };
  await click(h, 'Multi-phone', 'Host room');
  await h.getByLabel('Your name').fill('Rose');
  await click(h, 'Open room');
  const code = (await h.getByTestId('room-code').textContent())!;
  await click(h, 'Invite', 'Display code');
  const alt = (await h.getByTestId('invite-code').textContent())!;
  expect(alt).not.toBe(code);
  await expect(h.getByTestId('room-code')).not.toHaveText(code);
  await click(h, 'Done');
  await tv.goto('/');
  await click(tv, 'Multi-phone', 'Watch');
  await tv.getByLabel('Display code').fill(alt);
  await click(tv, 'Connect');
  await expect(tv.getByText('Waiting for the host')).toBeVisible();
  await g.goto('/');
  await click(g, 'Profiles', 'New profile');
  await g.getByLabel('Profile name').fill('Dylan');
  await click(g, 'Save profile', 'Back', 'Multi-phone', 'Join room', 'Profile');
  await g.getByRole('button', { name: /♠\s+Dylan/ }).click();
  await g.getByLabel('Room code').fill(code);
  await click(g, 'Connect');
  await click(h, 'Start game', 'Call 5');
  await click(g, 'Check');
  await expect(tv.getByRole('button', { name: 'My cards', exact: true })).toHaveCount(0);
  await expect(tv.getByRole('button', { name: 'Add my cards', exact: true })).toHaveCount(0);
  await expect(tv.getByRole('button', { name: 'Board', exact: true })).toHaveCount(0);
  for (let i = 0; i < 3; i++) {
    await click(g, 'Check');
    await click(h, 'Check');
  }
  await click(h, 'Enter cards', 'Manual showdown', 'Enter cards', 'Scan');
  await click(h, 'Whole card');
  await expect(h.getByText(/Both opposite corners/)).toBeVisible();
  await click(h, 'Corner');
  const corner = await h.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 303;
    const c = canvas.getContext('2d')!;
    c.fillStyle = '#fffcf6';
    c.fillRect(0, 0, 200, 303);
    c.fillStyle = '#112232';
    c.textAlign = 'center';
    c.font = 'bold 128px "Liberation Serif"';
    c.fillText('A', 100, 136);
    c.font = '105px "Liberation Serif"';
    c.fillText('♠', 100, 255);
    return canvas.toDataURL('image/jpeg', 0.91).split(',')[1];
  });
  const choosePhoto = async () => {
    const pick = h.waitForEvent('filechooser');
    await click(h, 'Choose photo');
    await (
      await pick
    ).setFiles({
      name: 'index.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from(corner, 'base64'),
    });
    await expect(h.getByRole('button', { name: 'Add card' })).toBeVisible();
  };
  await choosePhoto();
  await expect(h.getByLabel('Remove A of spades')).toHaveCount(0);
  await expect(g.getByText('A♠', { exact: true })).toHaveCount(0);
  await expect(tv.getByText('A♠', { exact: true })).toHaveCount(0);
  await click(h, 'Scan again');
  await choosePhoto();
  await click(h, 'Add card');
  await expect(h.getByLabel('Remove A of spades')).toBeVisible();
  await click(h, 'Scan');
  await choosePhoto();
  await expect(h.getByRole('button', { name: 'Add card' })).toBeDisabled();
  await click(
    h,
    'Enter manually',
    'K of spades',
    'J of spades',
    '♥ Hearts',
    '8 of hearts',
    '♣ Clubs',
    '2 of clubs',
    'Confirm board',
  );
  await g.setViewportSize({ width: 568, height: 320 });
  await expect(g.getByText('2♣', { exact: true }).first()).toBeInViewport({ ratio: 1 });
  await click(
    g,
    '♦ Diamonds',
    '7 of diamonds',
    '♥ Hearts',
    'Remove 7 of diamonds',
    '7 of diamonds',
    '♥ Hearts',
    'Q of hearts',
    'Confirm cards',
  );
  await expect(g.getByText('7♦', { exact: true })).toHaveCount(0);
  await g.getByRole('button', { name: 'Hold to show cards' }).hover();
  await g.mouse.down();
  await expect(g.getByText('7♦', { exact: true })).toBeVisible();
  await g.mouse.up();
  await expect(g.getByText('7♦', { exact: true })).toHaveCount(0);
  await click(h, 'Q of spades', '10 of spades', 'Confirm cards');
  await expect(h.getByText('Main · Rose · Royal Flush', { exact: true })).toBeVisible();
  await click(h, 'Review awards', 'Distribute');
  await expect(g.getByTestId('moment-win')).toContainText('Rose won!');
  await expect(tv.getByTestId('moment-win')).toContainText('Rose won!');
  for (const name of ['Winning five', 'Menu', 'Fold', 'Next hand'])
    await expect(tv.getByRole('button', { name, exact: true })).toHaveCount(0);
  await click(
    h,
    'Winning five',
    'Done',
    'Menu',
    'History',
    'Replay hand 1',
    'Next step',
    'Play',
    'Pause',
    'End',
    'Cards',
  );
  await expect(h.getByText('Main · Rose · Royal Flush', { exact: true })).toBeVisible();
  expect(JSON.stringify(await record(h))).not.toContain('7d');
  const results = await g.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith('feltline.personal.'))
      .map((k) => JSON.parse(localStorage[k])),
  );
  expect(results).toHaveLength(1);
  expect(results[0].player).toMatchObject({ name: 'Dylan', net: -10, played: 1 });
  expect(JSON.stringify(results)).not.toContain('7d');
});
test('profile, tournament levels, time bank, presets, late entry, awards and backup import', async ({
  page,
}) => {
  const press = tap(page);
  await press('Profiles');
  await press('New profile');
  await page.getByLabel('Profile name').fill('Nora');
  await press('Save profile');
  await press('Back');
  await roster(page, 2);
  await page.getByRole('button', { name: 'Profile', exact: true }).first().click();
  await page.getByRole('button', { name: /♠\s+Nora/ }).click();
  await press('Next · Seats');
  await press('Next · Blinds');
  await press('Tournament');
  await press('Enable timed levels');
  await page.getByLabel('Late until level').fill('1');
  await page.getByLabel('Ante', { exact: true }).first().fill('2');
  await press('Turn timer');
  await page.getByLabel('Turn seconds').fill('30');
  await page.getByLabel('Bank per player · sec').fill('10');
  await press('Presets');
  await page.getByLabel('Preset name').fill('Friday');
  await press('Save preset');
  await press('Load Friday');
  await press('Start game');
  await expect(page.getByText(/Ante 2/)).toBeVisible();
  await expect(page.getByText(/Bank 0:10/)).toBeVisible();
  await press('Fold');
  await press('Seats');
  await page.getByLabel('Player name', { exact: true }).fill('Miro');
  await press('Register');
  await expect(page.getByLabel(/Seat 3 · Miro/)).toBeVisible();
  await press('Awards');
  await expect(page.getByText('Biggest Pot', { exact: true })).toBeVisible();
  await press('Back');
  await press('Menu');
  await press('History');
  const [file] = await Promise.all([page.waitForEvent('download'), press('Backup')]);
  await press('Back');
  await press('Menu');
  await press('Save and exit');
  await press('Profiles');
  await expect(page.getByText(/0 wins \/ 1 hand/)).toBeVisible();
  await press('Back');
  await press('Saved Games');
  const [choose] = await Promise.all([page.waitForEvent('filechooser'), press('Import game')]);
  await choose.setFiles(await file.path());
  await expect(page.getByText('Home game · copy')).toBeVisible();
});
test('five card draw and Omaha have variant-specific actions on compact tables', async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 340 });
  const press = tap(page);
  await roster(page, 2);
  for (const name of [
    'Next · Seats',
    'Next · Blinds',
    'Five-Card Draw',
    'Start game',
    'Call 5',
    'Check',
    'Stand pat',
    '3',
    'Check',
    'Check',
  ])
    await press(name);
  await expect(page.getByRole('button', { name: 'Review awards' })).toBeVisible();
  for (const name of [
    'Menu',
    'Save and exit',
    'New Game',
    'Next · Seats',
    'Next · Blinds',
    'Omaha',
    'Start game',
    'Raise',
  ])
    await press(name);
  await expect(page.getByText('Min 20 · Max 30')).toBeVisible();
  await press('Maximum bet');
  await expect(page.getByText('Legal · total 30')).toBeVisible();
  await press('Minimum bet');
  await expect(page.getByText('Legal · total 20')).toBeVisible();
  for (const key of ['Clear', '3', '1']) await press(key);
  await expect(page.getByText('Above pot limit')).toBeVisible();
});
test('host handoff asks for matching short codes and reopens from the recipient', async ({
  page: h,
  context,
}) => {
  const g = await context.newPage();
  const click = async (p: Page, ...names: string[]) => {
    await p.bringToFront();
    for (const n of names) await tap(p)(n);
  };
  await click(h, 'Multi-phone', 'Host room');
  await h.getByLabel('Your name').fill('West');
  await click(h, 'Open room');
  const code = (await h.getByTestId('room-code').textContent())!;
  await g.goto('/');
  await click(g, 'Multi-phone', 'Join room');
  await g.getByLabel('Room code').fill(code);
  await g.getByLabel('Your name').fill('East');
  await click(g, 'Connect');
  await click(h, 'Start game', 'Fold', 'Seats', 'Make host');
  const number = await h.getByText(/^[0-9A-F]{8}$/).textContent();
  await expect(g.getByText(number!, { exact: true })).toBeVisible();
  await click(g, 'Codes match · Accept');
  await click(h, 'Codes match · Send');
  await click(g, 'Saved Games', 'Reopen room');
  await expect(g.getByRole('button', { name: 'Resume table' })).toBeDisabled();
  await expect(g.getByTestId('room-code')).not.toHaveText(code);
});

test('compact hand browser, tied standings, last table shortcut and saved game search', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const press = tap(page);
  await roster(page, 2);
  await startTable(page);
  for (const name of ['Fold', 'Next hand', 'Fold', 'Awards']) await press(name);
  await expect(page.getByText('All players tied')).toBeVisible();
  await expect(page.getByText('1000 chips each')).toBeVisible();
  for (const name of ['Back', 'Next hand', 'Menu', 'History']) await press(name);
  await page.getByLabel('Hand # or winner').fill('#1');
  await expect(page.getByRole('button', { name: 'Replay hand 1' })).toBeVisible();
  await press('Pot & stack breakdown');
  await expect(page.getByText(/Returned 5 to Player 2/)).toBeVisible();
  await press('Showdowns');
  await expect(page.getByText('No matching hands')).toBeVisible();
  await press('Show all hands');
  await press('Hand 2');
  await expect(page.getByRole('button', { name: 'Replay hand 2' })).toBeVisible();
  for (const name of ['Back', 'Menu', 'Save and exit']) await press(name);
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await press('Continue');
  await expect(page.getByRole('button', { name: 'Table menu' })).toContainText('#3 · Pre-flop');
  for (const name of [
    'Menu',
    'Save and exit',
    'New Game',
    'Next · Seats',
    'Next · Blinds',
    'Omaha',
    'Start game',
    'Menu',
    'Save and exit',
    'Saved Games',
    'Find a game',
  ])
    await press(name);
  const resumes = page.getByRole('button', { name: 'Resume', exact: true });
  await expect(resumes).toHaveCount(2);
  const search = page.getByLabel('Table, player or variant');
  await search.fill('holdem');
  await expect(resumes).toHaveCount(1);
  await search.fill('omaha');
  await expect(resumes).toHaveCount(1);
  await press('Clear search');
  await expect(resumes).toHaveCount(2);
});
test('blind schedule waits out a break and offers to return missing seats', async ({ page }) => {
  const press = tap(page);
  await page.clock.setFixedTime(new Date('2026-12-01T10:00:00Z'));
  await roster(page, 2);
  for (const name of ['Next · Seats', 'Next · Blinds', 'Tournament', 'Enable timed levels'])
    await press(name);
  await page.getByLabel('Minutes', { exact: true }).first().fill('1');
  await page.getByLabel('Break min').fill('1');
  await press('Start game');
  await press('Blind schedule');
  await expect(page.getByText('Break · 1 min')).toBeVisible();
  await press('Done');
  await press('Fold');
  await page.clock.setFixedTime(new Date('2026-12-01T10:01:01Z'));
  await expect(page.getByRole('button', { name: /Break ·/ })).toBeDisabled();
  await page.clock.setFixedTime(new Date('2026-12-01T10:02:01Z'));
  await expect(page.getByRole('button', { name: 'Next hand' })).toBeEnabled();
  for (const name of [
    'Seats',
    'Sit out',
    'Return players',
    'Return',
    'Next hand',
    'Blind schedule',
  ])
    await press(name);
  await expect(page.getByText(/This hand · 10 \/ 20/)).toBeVisible();
});
test('large text fits compact home and seven-digit standings', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const press = tap(page);
  for (const name of ['Settings', 'Appearance', 'Light', 'Back', 'Accessibility'])
    await press(name);
  for (const label of ['Larger text', 'Reduced motion'])
    await page.getByTestId(label).locator('..').click();
  await page.goto('/');
  await roster(page, 2);
  await press('Next · Seats');
  await press('Next · Blinds');
  await page.getByLabel('Starting chips', { exact: true }).fill('1000000');
  for (const name of ['Start game', 'Fold', 'Awards']) await press(name);
  const stacks = page.getByText('1005000 chips', { exact: true });
  await expect(stacks).toHaveCount(2);
  await expect(page.getByText('+5000 net', { exact: true })).toBeVisible();
  for (const name of ['Back', 'Menu', 'Save and exit']) await press(name);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  for (const text of ['FELTLINE', 'Home game', 'Hand 1 · Hand complete']) {
    const label = page.getByText(text, { exact: true });
    await expect(label).toBeVisible();
    expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), text).toBe(true);
  }
});
