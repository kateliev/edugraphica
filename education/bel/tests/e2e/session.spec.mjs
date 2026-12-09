// Click through one full session at 360×800 and 1280×800.
// Needs Playwright (not installed in the repo):  npm i -D @playwright/test && npx playwright install chromium
// Then, with `python tools/serve.py 8130` running:  npx playwright test education/bel/tests/e2e
import { test, expect } from '@playwright/test';

const URL = process.env.BEL_URL || 'http://localhost:8130/education/bel/';

for (const [w, hgt] of [[360, 800], [1280, 800]]) {
  test(`full session at ${w}x${hgt}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: hgt });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL);
    await page.getByRole('button', { name: 'Добави дете' }).click();
    await page.locator('#pname').fill('Тест');
    await page.getByRole('button', { name: 'Запази' }).click();
    await page.getByRole('button', { name: /Започни|Още веднъж/ }).click();

    for (let step = 0; step < 40; step++) {
      if (await page.locator('.stars').count()) break;
      if (await page.locator('.bin').count()) {
        const bins = page.locator('.bin');
        const n = await bins.count();
        let i = 0;
        while (await page.locator('.pool .card').count()) { await page.locator('.pool .card').first().click(); await bins.nth(i++ % n).click(); }
        await page.locator('.check-row .md-btn.filled').click();
      } else if (await page.locator('.group-grid .card').count()) {
        const size = Number((await page.locator('.item .md-body-medium').innerText()).match(/\d+/)[0]);
        while (await page.locator('.group-grid .card').count()) {
          for (let k = 0; k < size; k++) await page.locator('.group-grid .card:not(.selected)').first().click();
        }
      } else if (await page.locator('.tokens').count()) {
        const none = page.getByRole('button', { name: 'Няма грешка' });
        if (await none.count()) await none.click();
        else { await page.locator('.token').first().click(); await page.locator('.check-row .md-btn.filled').click(); }
      } else if (await page.locator('.cutbtn').count()) {
        await page.locator('.cutbtn').first().click();
        await page.locator('.check-row .md-btn.filled').click();
      } else {
        while (await page.locator('.option:not(:disabled)').count() && !(await page.locator('.md-sheet.ok, .md-sheet.bad').count())) {
          await page.locator('.option:not(:disabled)').first().click();
          await page.waitForTimeout(500);
        }
      }
      await expect(page.locator('.md-sheet.ok, .md-sheet.bad')).toBeVisible();
      await page.getByRole('button', { name: 'Напред' }).click();
    }
    await expect(page.locator('.stars')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
