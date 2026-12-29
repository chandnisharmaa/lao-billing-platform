import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import truth from '../fixtures/truth.json' with { type: 'json' };
import { addCase, fixture, upload, watchErrors, workspace } from './helpers';

for (const file of ['log.pdf', 'log-from-word.pdf', 'log-from-excel.pdf', 'log-table.docx', 'log-prose.docx', 'log.xlsx', 'log.csv', 'log-windows.csv'])
  test(`reads ${file} into a table in the browser`, async ({ page }) => {
    const errors = watchErrors(page);
    await upload(page, file);
    const rows = page.getByRole('region', { name: 'Entries read from the file' }).locator('tbody tr');
    await expect(rows).toHaveCount(truth.entries.length);
    await expect(rows.nth(2)).toContainText('section 7 expenses for childcare and orthodontic treatment');
    await expect(rows.nth(6)).toContainText('Justice Côté');
    expect(errors).toEqual([]);
  });

test('a full review: accept, fill, reject, override, edit, note, leave out, finish, export', async ({ page }) => {
  await upload(page, 'log-messy.csv');
  await page.getByLabel('How are dates like 03/04/2026 written?').selectOption('day-first');
  await expect(page.getByRole('region', { name: 'Entries read from the file' })).toContainText('Apr 3, 2026');
  await page.getByRole('checkbox', { name: /Call with client/ }).click();
  await expect(page.getByRole('heading', { name: '7 entries' })).toBeVisible();
  await page.getByLabel('Log name').fill('April dockets');
  await page.getByRole('button', { name: 'Save and review' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'April dockets' })).toBeVisible();

  // Accept a suggestion, then fill its blanks.
  const vague = page.getByRole('article', { name: 'Vague description' });
  await expect(vague).toContainText('Billing tips for family lawyers');
  await expect(vague).toContainText('High.');
  await vague.getByRole('button', { name: 'Accept suggestion' }).click();
  await expect(page.getByRole('article', { name: 'Blanks left to fill in' })).toBeVisible();
  await page.locator('.entry-actions').getByRole('button', { name: 'Edit entry' }).click();
  const editor = page.getByRole('form', { name: 'Edit entry' });
  await editor.getByLabel('Description').fill('Trial preparation: witness outline and document brief');
  await editor.getByLabel('Start').fill('09:00');
  await editor.getByLabel('End').fill('12:30');
  await editor.getByRole('button', { name: 'Save entry' }).click();
  await expect(page.getByRole('article', { name: 'Blanks left to fill in' })).toHaveCount(0);
  await expect(page.locator('.panel')).toContainText('Original entry');
  await expect(page.locator('.panel')).toContainText('Trial prep');

  // Override needs a reason. Reject does not.
  await page.getByRole('button', { name: 'Open entry 2' }).click();
  const voicemail = page.getByRole('article', { name: 'Voicemail or unanswered call' });
  await voicemail.getByRole('button', { name: 'Override' }).click();
  await voicemail.getByRole('button', { name: 'Override flag' }).click();
  await expect(voicemail).toContainText('Enter a short reason.');
  await voicemail.getByLabel(/Why is this entry right/).fill('The client picked up');
  await voicemail.getByRole('button', { name: 'Override flag' }).click();
  await expect(page.getByRole('article', { name: 'Voicemail or unanswered call' })).toContainText('Reason: The client picked up');
  await page.getByRole('button', { name: 'Open entry 3' }).click();
  await page.getByRole('article', { name: 'Vague description' }).getByRole('button', { name: 'Reject suggestion' }).click();
  await expect(page.getByRole('article', { name: 'Vague description' })).toContainText('Suggestion rejected');

  // Leave a duplicate out, and add a note.
  await page.getByRole('button', { name: 'Open entry 4' }).click();
  await page.getByRole('article', { name: 'Possible duplicate entry' }).getByRole('button', { name: 'Accept: leave it out' }).click();
  await expect(page.locator('.excluded-note')).toBeVisible();
  await page.getByLabel('Your note on this entry').fill('Same call logged twice');
  await page.getByRole('button', { name: 'Open entry 5' }).click();

  // Everything survives a reload.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'April dockets' })).toBeVisible();
  await page.getByRole('button', { name: 'Open entry 4' }).click();
  await expect(page.getByLabel('Your note on this entry')).toHaveValue('Same call logged twice');

  await page.getByRole('link', { name: 'Export and finish' }).click();
  await expect(page.locator('.export')).toContainText('1 entry left out');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV file' }).click()]);
  const csv = readFileSync(await download.path(), 'utf8');
  expect(download.suggestedFilename()).toBe('April dockets reviewed.csv');
  expect(csv).toContain('Trial preparation: witness outline and document brief');
  expect(csv.match(/Review file/g)).toHaveLength(1);
  expect(csv).not.toContain('picked up');
  expect(csv).not.toContain('logged twice');
  for (const name of ['Word document', 'Excel workbook', 'Export review record']) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    expect(readFileSync(await d.path()).subarray(0, 2).toString()).toBe('PK');
  }
  await page.getByRole('button', { name: 'Mark review complete' }).click();
  await expect(page.locator('.page-header .status')).toHaveText('Reviewed');
  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('region', { name: 'History' })).toContainText('overrode “Voicemail or unanswered call”');
});

test('the original comes back byte for byte after a review', async ({ page }) => {
  await upload(page, 'log.pdf');
  await page.getByRole('button', { name: 'Save and review' }).click();
  await page.getByRole('button', { name: 'Leave out' }).click();
  await page.getByRole('link', { name: 'Original document' }).click();
  await expect(page.getByText('This is the file exactly as you uploaded it.')).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download original' }).click()]);
  expect(readFileSync(await download.path()).equals(readFileSync(fixture('log.pdf')))).toBe(true);
});

test('linking a case brings its certificate into the review', async ({ page }) => {
  await addCase(page, { reference: '2024-0301', issue: '2025-02-05', authorized: '10' });
  await page.getByRole('link', { name: 'Upload a log for this case' }).click();
  await page.locator('#log-file').setInputFiles(fixture('log.csv'));
  await page.getByRole('button', { name: 'Save and review' }).click();
  await expect(page.getByLabel('Case')).toHaveValue(/.+/);
  await expect(page.locator('.whole-log')).toContainText('More hours than the certificate authorizes');
  await page.getByLabel('Case').selectOption('');
  await expect(page.locator('.whole-log')).toHaveCount(0);
  await expect(page.getByText('No case linked')).toBeVisible();
});

test('explains files it cannot read, and recovers', async ({ page }) => {
  await page.goto(workspace('logs'));
  const attempt = async (name: string, title: string) => {
    await page.locator('#log-file').setInputFiles(fixture(name));
    await expect(page.getByRole('alert')).toContainText(title);
  };
  await attempt('scan.pdf', 'This PDF is a scan');
  await attempt('locked.pdf', 'This PDF is password-protected');
  await page.locator('#log-file').setInputFiles({ name: 'x.docx', mimeType: '', buffer: Buffer.from('PK\u0003\u0004 not really') });
  await expect(page.getByRole('alert')).toContainText('can’t be read');
  await page.locator('#log-file').setInputFiles({ name: 'empty.csv', mimeType: 'text/csv', buffer: Buffer.alloc(0) });
  await expect(page.getByRole('alert')).toContainText('This file is empty');
  await page.locator('#log-file').setInputFiles({ name: 'notes.csv', mimeType: 'text/csv', buffer: Buffer.from('hello\nworld\n') });
  await expect(page.getByText('No entries were found')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save and review' })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.locator('#log-file').setInputFiles(fixture('log.csv'));
  await expect(page.getByRole('heading', { name: '10 entries' })).toBeVisible();
});

test('wrong columns can be corrected before saving', async ({ page }) => {
  await page.goto(workspace('logs'));
  await page.locator('#log-file').setInputFiles({ name: 'odd.csv', mimeType: 'text/csv', buffer: Buffer.from('When,Item,Effort\n2026-03-02,Review pension valuation,0.4\n2026-03-03,Draft reply on arrears,0.3\n') });
  await expect(page.getByRole('heading', { name: '2 entries' })).toBeVisible();
  await page.getByLabel('Effort').selectOption('ignore');
  await expect(page.getByRole('region', { name: 'Entries read from the file' })).toContainText('Missing');
  await page.getByLabel('Effort').selectOption('hours');
  await expect(page.getByRole('region', { name: 'Entries read from the file' })).not.toContainText('Missing');
});
