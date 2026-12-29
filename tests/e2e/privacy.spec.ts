import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { loadDemo, PAGES, upload, workspace } from './helpers';

test('nothing is requested from anywhere but this site', async ({ page, baseURL }) => {
  const outside: string[] = [];
  const posts: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith('http') && !r.url().startsWith(baseURL!)) outside.push(r.url());
    if (r.method() !== 'GET') posts.push(r.url());
  });
  page.on('websocket', (w) => outside.push(w.url()));
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await loadDemo(page);
  for (const [path] of PAGES) await page.goto(workspace(path));
  await upload(page, 'log.pdf');
  await page.getByRole('button', { name: 'Save and review' }).click();
  await page.getByRole('link', { name: 'Original document' }).click();
  await expect(page.locator('canvas')).toBeVisible();
  expect(outside).toEqual([]);
  expect(posts).toEqual([]);
});

test('the browser itself blocks any attempt to send data out', async ({ page }) => {
  for (const url of ['/', '/workspace/']) {
    await page.goto(url);
    const result = await page.evaluate(async () => {
      const blocked: string[] = [];
      document.addEventListener('securitypolicyviolation', (e) => blocked.push(e.effectiveDirective));
      const fetched = await fetch('https://example.com/', { method: 'POST', body: 'x', mode: 'no-cors' }).then(() => 'sent', () => 'refused');
      const beacon = new Promise((r) => setTimeout(r, 200));
      const image = new Image();
      image.src = 'https://example.com/pixel.gif';
      const form = Object.assign(document.createElement('form'), { action: 'https://example.com/', method: 'post', target: '_blank' });
      document.body.append(form);
      form.submit();
      await beacon;
      return { fetched, blocked };
    });
    expect(result.fetched).toBe('refused');
    expect(result.blocked).toEqual(expect.arrayContaining(['connect-src', 'img-src', 'form-action']));
  }
});

test('uses no cookies or web storage, and tells links nothing', async ({ page, context }) => {
  await loadDemo(page);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  await page.goto(workspace('rules'));
  const links = page.locator('a[href^="https://"]');
  expect(await links.count()).toBeGreaterThan(20);
  expect(await links.evaluateAll((all) => all.every((a) => (a as HTMLAnchorElement).rel.includes('noreferrer')))).toBe(true);
});

async function stored(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('tenths-workspace');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    const counts: Record<string, number> = {};
    for (const name of db.objectStoreNames)
      counts[name] = await new Promise((resolve) => {
        const request = db.transaction(name).objectStore(name).count();
        request.onsuccess = () => resolve(request.result);
      });
    db.close();
    return counts;
  });
}

test('delete controls remove what they say from the database itself', async ({ page }) => {
  await loadDemo(page);
  await page.goto(workspace('settings'));
  await expect.poll(async () => (await stored(page)).files).toBe(2);
  await page.getByRole('button', { name: 'Delete original files' }).click();
  await page.getByRole('button', { name: 'Delete files' }).click();
  await expect.poll(async () => (await stored(page)).files).toBe(0);
  expect((await stored(page)).logs).toBe(2);

  const all = page.getByRole('button', { name: 'Delete everything' });
  await expect(all).toBeDisabled();
  await page.getByLabel('Delete everything').fill('delete');
  await all.click();
  await expect(page.getByText('Everything has been deleted from this browser.')).toBeVisible();
  expect(Object.values(await stored(page)).every((n) => n === 0)).toBe(true);
  await page.reload();
  await page.goto(workspace('dashboard'));
  await expect(page.getByText('Nothing here yet')).toBeVisible();
});

test('a backup made here restores in a fresh browser', async ({ page, browser }) => {
  await loadDemo(page);
  await page.goto(workspace('settings'));
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Make a backup file' }).click()]);
  const file = await download.path();
  expect(JSON.parse(readFileSync(file, 'utf8')).cases).toHaveLength(3);
  const other = await (await browser.newContext()).newPage();
  await other.goto(new URL(workspace('settings'), page.url()).href);
  await other.locator('#backup-file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(other.getByRole('alert')).toContainText('not a backup made by this workspace');
  await other.locator('#backup-file').setInputFiles(file);
  await expect(other.getByText('Restore this backup?')).toBeVisible();
  await other.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(other.getByText('The backup has been restored.')).toBeVisible();
  await other.goto(new URL(workspace('cases'), page.url()).href);
  await expect(other.getByRole('link', { name: 'DEMO-103' })).toBeVisible();
});
