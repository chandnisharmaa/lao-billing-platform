import { expect, test } from '@playwright/test';
import { BUSINESS } from '../../src/config/brand';
import { loadDemo, workspace } from './helpers';

test('the footer reaches every policy, and the policies read without scripts', async ({ page, browser }) => {
  await page.goto('/');
  const footer = page.getByRole('navigation', { name: 'Policies and help' });
  for (const [name, heading] of [['Privacy', 'Privacy policy'], ['Terms', 'Terms of use'], ['Accessibility', 'Accessibility'], ['Contact', 'Privacy policy']] as const) {
    await page.goto('/');
    await footer.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  const plain = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await plain.goto('/privacy/');
  await expect(plain.getByText('GitHub logs and stores the IP address of everyone who visits')).toBeVisible();
  await expect(plain.getByRole('link', { name: 'Terms' })).toBeVisible();
});

test('the policies answer what small sites get asked about', async ({ page }) => {
  const text = async (path: string) => {
    await page.goto(path);
    const body = await page.locator('body').innerText();
    // Every shared part was filled in when the site was built.
    expect(await page.content()).not.toContain('<!--part:');
    return body;
  };
  const privacy = await text('/privacy/');
  for (const topic of ['Cookies', 'Deleting your information', 'Children', 'Contact', 'Last updated']) expect(privacy).toContain(topic);
  const terms = await text('/terms/');
  for (const topic of ['Price and refunds', 'doesn’t give legal advice', 'Governing law', 'Contact']) expect(terms).toContain(topic);
});

test('every policy page gives the contact email', async ({ page }) => {
  for (const path of ['/privacy/', '/terms/', '/accessibility/']) {
    await page.goto(path);
    await expect(page.getByRole('link', { name: BUSINESS.email }), path).toHaveAttribute('href', `mailto:${BUSINESS.email}`);
  }
});

test('the licences of everything that ships are published', async ({ request }) => {
  const response = await request.get('/licences.txt');
  expect(response.ok()).toBe(true);
  const text = await response.text();
  for (const name of ['react', 'pdfjs-dist', 'fflate', 'instrument-sans', 'source-serif-4']) expect(text).toContain(name);
  expect(text).toContain('SIL OPEN FONT LICENSE');
});

test('every picture has a description', async ({ page }) => {
  await page.goto('/');
  const pictures = page.locator('img');
  expect(await pictures.count()).toBeGreaterThan(0);
  for (const picture of await pictures.all()) expect((await picture.getAttribute('alt'))!.length).toBeGreaterThan(20);
});

test('can be installed, and opens saved work without a connection', async ({ page, context, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ name: 'Tenths Ontario', short_name: 'Tenths', display: 'standalone', start_url: './workspace/' });
  for (const icon of manifest.icons) expect((await request.get(`/${icon.src}`)).ok(), icon.src).toBe(true);

  await loadDemo(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.active?.state))).toBe('activated');
  await page.reload();
  await context.setOffline(true);
  await page.goto(workspace('logs'));
  await page.reload();
  await page.getByRole('link', { name: /parenting motion/ }).click();
  await expect(page.getByRole('button', { name: 'Open entry 5' })).toBeVisible();
  await page.goto('/privacy/');
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();

  // What is stored for offline use is this site's own files and nothing the lawyer entered.
  const kept = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) urls.push(new URL(r.url).pathname);
    return urls;
  });
  expect(kept).toContain('/workspace/');
  expect(kept.every((path) => /^\/(assets\/|icons\/|shots\/|workspace\/|privacy\/|terms\/|accessibility\/|favicon\.svg|licences\.txt|manifest\.webmanifest|$)/.test(path))).toBe(true);
});
