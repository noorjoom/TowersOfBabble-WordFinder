import { expect, test, type Page } from '@playwright/test';

const BATCH = 500;
const rows = (page: Page) => page.locator('#results tr');
const chip = (page: Page, group: string, text: string) => page.locator(`${group} .chip`, { hasText: text });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('words loaded', { timeout: 30_000 });
});

test('cursed only lists just the cursed words', async ({ page }) => {
  await chip(page, '#cursed', 'Cursed only').click();
  await expect(page.locator('#count')).toHaveText('83 words found');
  await expect(page.locator('#results .badge')).toHaveCount(83);
  await expect(page.locator('#show-more')).toBeHidden();
});

test('sort by most points reorders the results', async ({ page }) => {
  await page.getByLabel('Rack letters').fill('ahvrstedmnoc');
  const firstWord = page.locator('#results td.word .w').first();
  await expect(firstWord).toHaveText('anchorets');
  await page.getByLabel('Sort by').selectOption('Most points');
  await expect(page.locator('#results td.points').first()).toHaveText('19');
});

test('stats can match any or all of the selected', async ({ page }) => {
  const count = async () => Number((await page.locator('#count').textContent())!.split(' ')[0]!.replaceAll(/\D/g, ''));
  await page.getByLabel('Rack letters').fill('ahvrstedmnoc');
  await page.getByLabel('slow', { exact: true }).check({ force: true });
  await page.getByLabel('splash', { exact: true }).check({ force: true });
  await expect(rows(page).first()).toContainText(/SLOW|SPLASH/);
  const anyCount = await count();
  await page.getByRole('radiogroup', { name: 'Match stats' }).getByText('All', { exact: true }).click();
  await expect.poll(count).toBeLessThan(anyCount);
  const stats = await page.locator('#results td.stats').allTextContents();
  expect(stats.length).toBeGreaterThan(0);
  for (const s of stats) expect(s).toMatch(/SLOW[^]*SPLASH|SPLASH[^]*SLOW/);
});

test('harvester resources can match all of the selected', async ({ page }) => {
  await chip(page, '#resources', 'ore').click();
  await chip(page, '#resources', 'crystal').click();
  await page.getByRole('radiogroup', { name: 'Match resources' }).getByText('All', { exact: true }).click();
  // 518 words gather ore + crystal, 448 gather all three.
  await expect(page.locator('#count')).toContainText('966 words found');
});

test('scrolling loads every result', async ({ page }) => {
  await page.getByLabel('Rack letters').fill('ahvrstedmnoc');
  await expect(page.locator('#count')).toHaveText('2,077 words found (showing 500)');
  await expect(rows(page)).toHaveCount(BATCH);
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(rows(page)).toHaveCount(2077, { timeout: 200 });
  }).toPass();
  await expect(page.locator('#count')).toHaveText('2,077 words found');
  await expect(page.locator('#show-more')).toBeHidden();
  const words = await page.locator('#results td.word .w').allTextContents();
  expect(new Set(words).size).toBe(2077);
});

test('a new search starts again from the first batch', async ({ page }) => {
  await page.getByLabel('Rack letters').fill('ahvrstedmnoc');
  await expect(rows(page)).toHaveCount(BATCH);
  // Dispatched without scrolling, so only the button itself loads rows.
  await page.locator('#show-more').dispatchEvent('click');
  await expect(rows(page)).toHaveCount(2 * BATCH);
  // Back to the top, where "Sort by" is; staying at the bottom would rightly load more rows.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByLabel('Sort by').selectOption('Most points');
  await expect(page.locator('#count')).toContainText('(showing 500)');
  await expect(rows(page)).toHaveCount(BATCH);
});

test('leaving a filter field keeps the loaded rows', async ({ page }) => {
  const rack = page.getByLabel('Rack letters');
  await rack.fill('ahvrstedmnoc');
  await expect(rows(page)).toHaveCount(BATCH);
  const firstRow = await rows(page).first().elementHandle();
  await rack.blur();
  await page.waitForTimeout(400); // longer than the search debounce
  expect(await firstRow!.evaluate((row) => row.isConnected)).toBe(true);
});

test('"Show more" works by keyboard and moves focus to the first new row', async ({ page }) => {
  // No rack, so rows have no buttons of their own between "Sort by" and "Show more".
  await page.getByLabel('Pattern').fill('*ing');
  await expect(rows(page)).toHaveCount(BATCH);
  const more = page.getByRole('button', { name: 'Show more' });
  await page.getByLabel('Sort by').focus();
  await page.keyboard.press('Tab');
  await expect(more).toBeFocused();
  await page.waitForTimeout(400); // auto-loading would push the focused button off screen
  await expect(rows(page)).toHaveCount(BATCH);
  await expect(more).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(rows(page).nth(BATCH)).toBeFocused();
  await expect(rows(page).nth(BATCH)).toBeInViewport();
});

test('cursed words without game stats show up in search and lookup', async ({ page }) => {
  await page.getByLabel('Rack letters').fill('yeet');
  const row = rows(page).filter({ has: page.getByText('yeet', { exact: true }) });
  await expect(row.locator('.badge')).toHaveText('cursed');
  await expect(row.locator('td.kind')).toHaveText('Unknown');
  await expect(row.locator('td.points')).toHaveText('7');
  await expect(row.locator('td.stats')).toHaveText('Not in the game data');
  await page.getByLabel('Word', { exact: true }).fill('yeet');
  await expect(page.locator('#lookup-result')).toContainText('Not in the game data');
});
