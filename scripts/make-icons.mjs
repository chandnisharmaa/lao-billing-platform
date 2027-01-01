/** Draws the app icons from the mark. Run `node scripts/make-icons.mjs` after changing the logo. */
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const out = fileURLToPath(new URL('../public/icons/', import.meta.url));
const mark = (scale) =>
  `<svg viewBox="0 0 64 64" style="width:${scale}%;height:${scale}%"><circle cx="32" cy="32" r="23" fill="none" stroke="#fff" stroke-width="13"/><path d="M32 1.5A30.5 30.5 0 0 1 49.93 7.32L41.99 18.25A17 17 0 0 0 32 15Z" fill="#ff7a6b" stroke="#0f2440" stroke-width="2.5"/></svg>`;

// Maskable icons keep clear of the edge, because phones crop them to a circle or rounded square.
const icons = [
  ['icon-192.png', 192, 62],
  ['icon-512.png', 512, 62],
  ['icon-maskable-512.png', 512, 50],
  ['apple-touch-icon.png', 180, 60],
];

const browser = await chromium.launch();
await Promise.all(
  icons.map(async ([name, size, scale]) => {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#0f2440">${mark(scale)}</body>`);
    await page.screenshot({ path: out + name });
  }),
);
await browser.close();
