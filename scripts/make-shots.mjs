/**
 * Takes the phone screenshots shown on the website from the real app with its demonstration data.
 * Build first (`npm run build`), then run `node scripts/make-shots.mjs`. Needs Python with Pillow.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const out = fileURLToPath(new URL('../public/shots/', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'owed-shots-'));
const server = await preview({ preview: { port: 4199, host: '127.0.0.1' } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 750 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
const base = 'http://127.0.0.1:4199/workspace/';

const save = async (name) => {
  const png = join(work, `${name}.png`);
  await page.screenshot({ path: png });
  const made = spawnSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], quality=82, method=6)', png, `${out}${name}.webp`]);
  if (made.status !== 0) throw new Error(String(made.stderr));
};

await page.goto(`${base}#/dashboard?demo=1`);
await page.getByText('You’re looking at demonstration data.').waitFor();
// The notice belongs in the app. In a picture of the app the website labels it instead.
await page.addStyleTag({ content: '.demo-bar{display:none}' });
await save('phone-home');

await page.locator('.listing a[href*="#/logs/"]').first().click();
await page.locator('.entries tr', { hasText: 'Letter to counsel' }).first().getByRole('button').click();
await page.getByRole('button', { name: 'All entries' }).waitFor();
await save('phone-log');
await browser.close();
await new Promise((done) => server.httpServer.close(done));
