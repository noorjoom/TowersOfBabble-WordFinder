import { expect, test, type Page } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844, cards: true },
  { name: 'tablet', width: 768, height: 1024, cards: true },
  { name: 'desktop', width: 1280, height: 900, cards: false },
] as const;

async function loadWithResults(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('words loaded', { timeout: 30_000 });
  await page.getByLabel('Rack letters').fill('ahvrstedmnoc');
  await page.getByLabel('Word', { exact: true }).fill('tea');
  await expect(page.locator('#count')).toContainText('words found');
  await expect(page.locator('#lookup-result')).toContainText('Harvester');
}

for (const vp of VIEWPORTS) {
  test.describe(`${vp.name} (${vp.width}px)`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('page never scrolls sideways', async ({ page }) => {
      await loadWithResults(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBe(0);
    });

    test(vp.cards ? 'results are shown as cards' : 'results are shown as a table', async ({ page }) => {
      await loadWithResults(page);
      await expect(page.locator('table thead')).toBeVisible({ visible: !vp.cards });
      const row = page.locator('#results tr').first();
      const display = await row.evaluate((el) => getComputedStyle(el).display);
      expect(display).toBe(vp.cards ? 'grid' : 'table-row');
    });

    test('rack and lookup inputs are fully on screen', async ({ page }) => {
      await loadWithResults(page);
      for (const label of ['Rack letters', 'Pattern']) {
        const box = await page.getByLabel(label).boundingBox();
        expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width);
      }
      const lookup = await page.getByLabel('Word', { exact: true }).boundingBox();
      expect(lookup!.x + lookup!.width).toBeLessThanOrEqual(vp.width);
    });
  });
}

test.describe('small phone (320px) with long words', () => {
  test.use({ viewport: { width: 320, height: 700 } });

  test('word and kind both fit inside each card', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('status')).toContainText('words loaded', { timeout: 30_000 });
    await page.getByLabel('Rack letters').fill('abcdefghijklmnopqrstuvwxyz');
    await expect(page.locator('#count')).toContainText('words found');
    const clipped = await page.locator('#results td.kind, #results td.word').evaluateAll((cells) =>
      cells.filter((c) => c.scrollWidth > c.clientWidth + 1).length);
    expect(clipped).toBe(0);
    const offScreen = await page.locator('#results td.kind, #results td.points').evaluateAll((cells) =>
      cells.filter((c) => c.getBoundingClientRect().right > c.closest('.table-scroll')!.getBoundingClientRect().right + 0.5).length);
    expect(offScreen).toBe(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBe(0);
  });
});
