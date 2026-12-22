import { expect, test, type Page } from '@playwright/test';

const rack = (page: Page) => page.getByLabel('Rack letters');
const useWord = (page: Page, area: string, word: string) =>
  page.locator(area).getByRole('button', { name: `Use this word: ${word}`, exact: true }).first();
const openClear = (page: Page) => page.locator('#clear-rack summary').click();

for (const viewport of [{ width: 1280, height: 900 }, { width: 320, height: 700 }]) {
  test.describe(`rack tools (${viewport.width}px)`, () => {
    test.use({ viewport });

    test.beforeEach(async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('status')).toContainText('words loaded', { timeout: 30_000 });
    });

    test('using a word removes its letters, and undo brings them back', async ({ page }) => {
      await rack(page).fill('aabtre');
      await useWord(page, '#results', 'bat').click();
      await expect(rack(page)).toHaveValue('are');
      await expect(page.locator('#rack-tiles .tile')).toHaveCount(3);
      await expect(page.locator('#used-word')).toContainText('Used BAT, 3 letters left');
      await expect(page.locator('#rack-tiles')).toBeInViewport();
      for (const word of await page.locator('#results td.word .w').allTextContents()) expect(word).toMatch(/^[are]{3}$/);
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(rack(page)).toHaveValue('aabtre');
      await expect(useWord(page, '#results', 'bat')).toBeVisible();
      await expect(page.locator('#used-word')).toBeEmpty();
    });

    test('an option can be played word by word until the rack is empty', async ({ page }) => {
      await rack(page).fill('ahvrstedmnoc');
      await openClear(page);
      const best = page.locator('.clear-option').first();
      await expect(best).toContainText('Uses every letter');
      await expect(best.locator('.w')).toHaveCount(2);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBe(0);
      await best.getByRole('button').first().click();
      await expect(best.locator('.w')).toHaveCount(1);
      await best.getByRole('button').first().click();
      await expect(rack(page)).toHaveValue('');
      await expect(page.locator('#used-word')).toContainText('your rack is empty');
      await expect(page.locator('#rack-tiles .tile')).toHaveCount(0);
    });
  });
}

test.describe('rack messages', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('status')).toContainText('words loaded', { timeout: 30_000 });
  });

  test('without a rack there is no "Use this word" button', async ({ page }) => {
    await page.getByLabel('Pattern').fill('*ing');
    await expect(page.locator('#results tr').first()).toBeVisible();
    await expect(page.locator('#results button')).toHaveCount(0);
  });

  test('clear the rack follows typing and explains each case', async ({ page }) => {
    await openClear(page);
    const result = page.locator('#clear-result');
    await expect(result).toContainText('Type your letters above first');
    await rack(page).fill('aaeeiioouu');
    await expect(result.locator('.clear-option').first()).toContainText('Reroll:');
    await expect(page.locator('#clear-status')).toHaveText(/^\d options? with 4 letters left\.$/);
    await rack(page).fill('qzx');
    await expect(result).toContainText('No word can be made');
    await rack(page).fill('abcdefghijklmnop');
    await expect(result).toContainText('up to 15 letters');
  });

  test('the used-word message is rendered while empty, so screen readers announce it', async ({ page }) => {
    await expect(page.locator('#used-word')).toBeEmpty();
    await expect(page.locator('#used-word')).not.toHaveCSS('display', 'none');
  });

  test('typing after using a word removes the outdated undo', async ({ page }) => {
    await rack(page).fill('aabtre');
    await useWord(page, '#results', 'bat').click();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await rack(page).fill('ares');
    await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  });
});
