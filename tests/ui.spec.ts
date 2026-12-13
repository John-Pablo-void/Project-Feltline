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
  await expect(page.getByTestId('moment-win')).toContainText('Player 2 wins');
  await press('View summary');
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
  await expect(page.getByTestId('moment-win')).toContainText('Player 4 wins');
  await page.waitForTimeout(1000);
  await expect(page.getByTestId('moment-win')).toBeVisible();
  await expect(page.getByText('Next hand')).toBeVisible();
  await expect(page.getByText('Player 4 +30', { exact: true })).toBeVisible();
  await expect(page.getByText('1020', { exact: true })).toBeVisible();
  await expect(page.getByText('1990', { exact: true })).toBeVisible();
});
test('rulebook tiles and topic search', async ({ page }) => {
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
  await press('View summary');
  await press('Menu');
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
