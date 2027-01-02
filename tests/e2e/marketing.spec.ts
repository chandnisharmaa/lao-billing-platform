import { expect, test } from '@playwright/test';
import { addCase, overflow, watchErrors, workspace } from './helpers';

test('tells the story in order and leads to the workspace', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your work deserves to be paid for.');
  const headings = await page.locator('main h2').allTextContents();
  expect(headings).toHaveLength(6);
  await expect(page.locator('main > section')).toHaveCount(7);
  // The same button in the header, beside the headline and at the end.
  const tries = page.getByRole('link', { name: 'Try Tenths' });
  await expect(tries).toHaveCount(3);
  await expect(page.locator('.site-header').getByRole('link', { name: 'Try Tenths' })).toBeVisible();
  await page.locator('.hero').getByRole('link', { name: 'Try Tenths' }).click();
  await expect(page).toHaveURL(/\/workspace\//);
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('reveals each section as it is reached, once', async ({ page }) => {
  await page.goto('/');
  const last = page.locator('.final h2');
  expect(await last.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
  await expect(page.locator('.privacy h2')).not.toHaveClass(/is-in/);
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveClass(/is-in/);
  await expect.poll(() => last.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(last).toHaveClass(/is-in/);
});

test('never shows content and then takes it away', async ({ page }) => {
  // Records the opacity of the last heading on every frame from the first render.
  await page.addInitScript(() => {
    const seen: number[] = [];
    (window as unknown as { seen: number[] }).seen = seen;
    const tick = () => {
      const el = document.querySelector('.final h2');
      if (el) seen.push(Number(getComputedStyle(el).opacity));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.goto('/');
  await page.waitForTimeout(700);
  expect(new Set(await page.evaluate(() => (window as unknown as { seen: number[] }).seen))).toEqual(new Set([0]));
});

test('moves only opacity and position, and never makes body text wait', async ({ page }) => {
  await page.goto('/');
  await page.locator('.entries-plain').scrollIntoViewIfNeeded();
  const note = page.locator('.entry-note').nth(1);
  await expect(note).toHaveClass(/is-in/);
  const style = await note.evaluate((el) => {
    const s = getComputedStyle(el);
    return { delay: parseFloat(s.transitionDelay), properties: s.transitionProperty };
  });
  expect(style.delay).toBeGreaterThan(0.1);
  expect(style.delay).toBeLessThan(1);
  expect(style.properties).toBe('opacity, transform');
  await expect(page.locator('p[data-reveal], .hero [data-reveal]')).toHaveCount(0);
});

test('explains what 0.4 hours means, in minutes and dollars', async ({ page }) => {
  await page.goto('/');
  const answer = page.locator('.dial output');
  await expect(answer).toContainText('24 minutes');
  await expect(answer).toContainText('$50.54');
  const slider = page.getByRole('slider', { name: 'Hours' });
  await expect(slider).toBeInViewport();
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(answer).toContainText('30 minutes');
  await expect(slider).toHaveAttribute('aria-valuetext', '0.5 hours, 30 minutes, $63.18');
  await expect(page.locator('.dial .is-on')).toHaveCount(5);
  await page.keyboard.press('End');
  await expect(answer).toContainText('1 hour$126.35');
});

test('the sample data link opens a filled app, and leaves existing work alone', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Look around with sample data' }).click();
  await expect(page.getByText('You’re looking at demonstration data.')).toBeVisible();
  await expect(page).toHaveURL(/#\/dashboard$/);
  await page.goto(workspace('settings'));
  await page.getByRole('button', { name: 'Remove demonstration data' }).click();
  await addCase(page, { reference: 'MINE-1' });
  await page.goto(workspace('dashboard?demo=1'));
  await expect(page).toHaveURL(/#\/dashboard$/);
  await page.goto(workspace('cases'));
  await expect(page.getByRole('link', { name: 'MINE-1' })).toBeVisible();
  await expect(page.getByText('You’re looking at demonstration data.')).toBeHidden();
});

test('shows everything at once when motion is reduced', async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('/');
  const hidden = await page.locator('[data-reveal]').evaluateAll((els) => els.filter((el) => getComputedStyle(el).opacity !== '1').length);
  expect(hidden).toBe(0);
});

test('the log preview and deadline calculator respond', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Voicemail' }).click();
  await expect(page.locator('.preview-note')).toContainText('not to bill for voicemail messages');
  await expect(page.locator('.preview-note')).toBeInViewport();
  await page.getByLabel('Certificate issue date').fill('2013-02-05');
  await expect(page.locator('.due')).toContainText('August 5, 2014');
  await expect(page.locator('.due')).toContainText('August 5, 2016');
  await page.getByLabel('Certificate issue date').fill('');
  await expect(page.getByText('Enter a full date to see the deadlines.')).toBeVisible();
});

for (const width of [320, 390, 768, 1024, 1440, 1920])
  test(`fits a ${width} pixel screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    expect(await overflow(page)).toBe(0);
    await expect(page.locator('.hero').getByRole('link', { name: 'Try Tenths' })).toBeInViewport();
  });

test('keeps to plain claims', async ({ page }) => {
  for (const url of ['/', '/workspace/#/settings']) {
    await page.goto(url);
    await page.waitForTimeout(300);
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/AI[- ]powered|revolutionary|cutting[- ]edge|next[- ]generation|guarantee|100%|bank[- ]grade|military[- ]grade|completely secure|student project|prototype|experiment|testimonial/i);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(text).toContain('Legal Aid Ontario did not make it, does not run it and has not endorsed it.');
  }
});
