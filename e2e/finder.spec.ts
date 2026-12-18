import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('words loaded', { timeout: 30_000 });
});

test('rack search lists buildable words, longest first', async ({ page }) => {
  await page.getByLabel('Rack letters').fill('retains');
  await expect(page.locator('#count')).toContainText('words found');
  const firstWord = await page.locator('#results td.word .w').first().textContent();
  expect(firstWord).toHaveLength(7);
});

test('rack letters show as tiles with point values', async ({ page }) => {
  await page.getByLabel('Rack letters').fill('qe');
  const tiles = page.locator('#rack-tiles .tile');
  await expect(tiles).toHaveCount(2);
  await expect(tiles.nth(0)).toHaveText('q10');
  await expect(tiles.nth(1)).toHaveText('e1');
});

test('kind labels use the game kind colors', async ({ page }) => {
  await page.getByLabel('Pattern').fill('axe');
  const kind = page.locator('#results .kind-label').first();
  await expect(kind).toHaveText('Harvester');
  await expect(kind).toHaveCSS('color', 'rgb(179, 210, 26)');
});

test('rack + pattern + kind filter combine', async ({ page }) => {
  await page.getByLabel('Rack letters').fill('actingsx');
  await page.getByLabel('Pattern').fill('*ing');
  await page.locator('#kinds .chip', { hasText: 'Tower' }).click();
  await expect(page.getByLabel('Tower')).toBeChecked();
  await expect(page.locator('#count')).toContainText('words found');
  const words = await page.locator('#results td.word .w').allTextContents();
  expect(words.length).toBeGreaterThan(0);
  for (const w of words) expect(w).toMatch(/ing$/);
  const kinds = await page.locator('#results tr td:nth-child(2)').allTextContents();
  expect(kinds.every((k) => k === 'Tower')).toBe(true);
});

test('invalid pattern shows a readable error and clears stale results', async ({ page }) => {
  await page.getByLabel('Rack letters').fill('retains');
  await expect(page.locator('#count')).toContainText('words found');
  await page.getByLabel('Pattern').fill('c.t');
  await expect(page.getByRole('alert')).toContainText('Pattern can only contain');
  await expect(page.locator('#count')).toHaveText('');
  await expect(page.locator('#results tr')).toHaveCount(0);
});

test('lookup shows kind, stats and definition', async ({ page }) => {
  await page.getByLabel('Word', { exact: true }).fill('aardvark');
  const result = page.locator('#lookup-result');
  await expect(result).toContainText('Kind');
  await expect(result).toContainText('(noun)', { timeout: 30_000 });
});

test('lookup of an unknown word says so', async ({ page }) => {
  await page.getByLabel('Word', { exact: true }).fill('qzxqzx');
  await expect(page.locator('#lookup-result')).toContainText("not in the game's dictionary");
});
