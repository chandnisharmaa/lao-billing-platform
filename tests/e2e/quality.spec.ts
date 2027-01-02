import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loadDemo, overflow, PAGES, upload, watchErrors, workspace } from './helpers';

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

test('the website and the policy pages pass an accessibility audit', async ({ browser }) => {
  for (const viewport of [{ width: 1360, height: 900 }, { width: 390, height: 844 }]) {
    const page = await (await browser.newContext({ viewport, reducedMotion: 'reduce' })).newPage();
    for (const path of ['/', '/privacy/', '/terms/', '/accessibility/']) {
      await page.goto(path);
      expect(await audit(page), path).toEqual([]);
      expect(await overflow(page), `${path} overflow`).toBe(0);
    }
  }
});

for (const [width, height] of [[1360, 900], [390, 844]] as const)
  test(`every workspace screen passes an audit and fits at ${width} pixels`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.setViewportSize({ width, height });
    await page.goto(workspace());
    expect(await audit(page), 'empty dashboard').toEqual([]);
    await loadDemo(page);
    const check = async (name: string) => {
      await page.waitForTimeout(150);
      expect(await audit(page), name).toEqual([]);
      expect(await overflow(page), `${name} overflow`).toBe(0);
    };
    for (const [path, heading] of PAGES) {
      await page.goto(workspace(path));
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expect(page).toHaveTitle(`${heading} | Tenths Ontario`);
      await check(path);
    }
    await page.goto(workspace('cases'));
    await page.getByRole('link', { name: 'DEMO-101' }).click();
    await check('case');
    await page.getByRole('link', { name: 'Edit case' }).click();
    await check('case form');
    await page.goto(workspace('logs'));
    await page.getByRole('link', { name: /parenting motion/ }).click();
    await check('review');
    await page.getByRole('button', { name: 'Open entry 5' }).click();
    await check('entry');
    await page.locator('.entry-actions').getByRole('button', { name: 'Edit entry' }).click();
    await check('entry editor');
    for (const tab of ['Export and finish', 'Original document', 'History']) {
      await page.getByRole('link', { name: tab }).click();
      await check(tab);
    }
    await page.goto(workspace('requests'));
    await page.getByRole('link', { name: /Demonstration request/ }).click();
    await check('request details');
    await page.getByRole('button', { name: 'Write the draft' }).click();
    await check('draft');
    await page.goto(workspace('rules/family-tariff-table'));
    await check('rule');
    await page.goto(workspace('rules/tariff-daily-limit?edit=1'));
    await check('rule form');
    await page.goto(workspace('deadlines'));
    await page.getByRole('button', { name: 'Add a deadline' }).click();
    await check('deadline form');
    await upload(page, 'log-messy.csv');
    await check('import');
    expect(errors).toEqual([]);
  });

test('works from the keyboard alone', async ({ page }) => {
  await loadDemo(page);
  await page.goto(workspace('logs'));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const link = page.getByRole('link', { name: /parenting motion/ });
  for (let i = 0; i < 25 && !(await link.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  const row = page.getByRole('button', { name: 'Open entry 5' });
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Entry 5' })).toBeVisible();
  const accept = page.getByRole('button', { name: 'Accept: leave it out' });
  await accept.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('.excluded-note')).toBeVisible();
});

test('a phone gets a tab bar, with the rest under More', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(workspace());
  await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeHidden();
  const bar = page.getByRole('navigation', { name: 'Main' });
  await bar.getByRole('link', { name: 'Deadlines' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Billing Deadlines' })).toBeVisible();
  await expect(bar.getByRole('link', { name: 'Deadlines' })).toHaveAttribute('aria-current', 'page');
  const more = bar.getByRole('button', { name: 'More' });
  await more.click();
  await page.keyboard.press('Escape');
  await expect(bar.getByRole('link', { name: 'Settings' })).toHaveCount(0);
  await more.click();
  await bar.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(bar.getByRole('link', { name: 'Settings' })).toHaveCount(0);
  for (const target of await bar.locator('a, button').all()) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test('on a phone the entry list and the entry take turns', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loadDemo(page);
  await page.goto(workspace('logs'));
  await page.getByRole('link', { name: /parenting motion/ }).click();
  await expect(page.locator('.panel')).toBeHidden();
  const row = page.getByRole('button', { name: 'Open entry 5' });
  await row.click();
  await expect(page.getByRole('heading', { name: 'Entry 5' })).toBeFocused();
  await expect(page.getByRole('region', { name: 'Entries' })).toBeHidden();
  await page.getByRole('button', { name: 'All entries' }).click();
  await expect(row).toBeFocused();
  await expect(row).toBeInViewport();
});

test('unknown addresses and missing records are explained', async ({ page }) => {
  for (const [path, text] of [['nowhere', 'Page not found'], ['cases/gone', 'Case not found'], ['logs/gone', 'Log not found'], ['requests/gone', 'Request not found'], ['rules/gone', 'Rule not found']] as const) {
    await page.goto(workspace(path));
    await expect(page.getByRole('heading', { level: 1, name: text })).toBeVisible();
  }
});

test('says so when the browser refuses to store anything, and still works', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: { open: () => { throw new Error('blocked'); } } });
  });
  await page.goto(workspace());
  await expect(page.getByRole('alert')).toContainText('isn’t letting Tenths save anything');
  await page.getByRole('button', { name: 'Load demonstration data' }).click();
  await expect(page.getByRole('region', { name: 'Work logs' })).toContainText('Demonstration log');
});

test('says so when a save fails', async ({ page }) => {
  await loadDemo(page);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
  });
  await page.goto(workspace('cases'));
  await page.getByRole('link', { name: 'DEMO-101' }).click();
  await page.getByRole('button', { name: 'Start a request for this case' }).click();
  await expect(page.getByRole('alert')).toContainText('storage for this site is full');
});

test('nothing is cut off at 400% zoom or with wide text spacing', async ({ browser }) => {
  const pages = ['/', '/privacy/', '/terms/', ...PAGES.map(([path]) => workspace(path))];
  // A 1280 pixel window at 400% has the room of a 320 pixel one.
  const zoomed = await (await browser.newContext({ viewport: { width: 320, height: 256 } })).newPage();
  const spaced = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  for (const page of [zoomed, spaced]) {
    await loadDemo(page);
    for (const path of pages) {
      await page.goto(path);
      if (page === spaced) await page.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}' });
      await page.waitForTimeout(100);
      expect(await overflow(page), `${path} ${page === spaced ? 'spaced' : 'zoomed'}`).toBe(0);
    }
  }
});
