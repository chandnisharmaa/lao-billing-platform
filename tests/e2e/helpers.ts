import { expect, type Page } from '@playwright/test';
import { resolve } from 'node:path';

export const fixture = (name: string) => resolve(import.meta.dirname, '../fixtures', name);
export const workspace = (path = '') => `/workspace/#/${path}`;

export const PAGES: [path: string, heading: string][] = [
  ['dashboard', 'Dashboard'],
  ['logs', 'Review Work Log'],
  ['requests', 'Additional Hours Requests'],
  ['cases', 'Cases'],
  ['deadlines', 'Billing Deadlines'],
  ['rules', 'LAO Billing Rules'],
  ['settings', 'Settings'],
];

/** Fails the test on any script error or console error. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

export async function loadDemo(page: Page) {
  await page.goto(workspace());
  await page.getByRole('button', { name: 'Load demonstration data' }).click();
  await expect(page.getByText('You’re looking at demonstration data.')).toBeVisible();
}

export async function addCase(page: Page, fields: { reference: string; issue?: string; authorized?: string; used?: string; matter?: string }) {
  await page.goto(workspace('cases/new'));
  await page.getByLabel('File reference').fill(fields.reference);
  await page.getByLabel('Matter type').selectOption(fields.matter ?? 'Child support');
  if (fields.issue) await page.getByLabel('Issue date').fill(fields.issue);
  if (fields.authorized) await page.getByLabel('Authorized hours').fill(fields.authorized);
  if (fields.used) await page.getByLabel('Hours used so far').fill(fields.used);
  await page.getByRole('button', { name: 'Save case' }).click();
  await expect(page.getByRole('heading', { level: 1, name: fields.reference })).toBeVisible();
}

export async function upload(page: Page, file: string) {
  await page.goto(workspace('logs'));
  await page.locator('#log-file').setInputFiles(fixture(file));
  await expect(page.getByRole('heading', { name: 'Check what was read' })).toBeVisible();
}

export async function overflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}
