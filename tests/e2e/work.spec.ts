import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { addCase, loadDemo, watchErrors, workspace } from './helpers';

test('an hours request stays locked until every section is read and approved', async ({ page }) => {
  await addCase(page, { reference: '2025-0148', issue: '2026-02-05', authorized: '25', used: '31.5' });
  await page.getByRole('button', { name: 'Start a request for this case' }).click();
  await expect(page.getByLabel('Authorized hours', { exact: true })).toHaveValue('25');
  await page.getByRole('radio', { name: /Discretionary increase/ }).check();
  await page.getByLabel('Additional hours requested').fill('6.5');
  await page.getByLabel('Brief description of the case').fill('Support application against a self-employed payor');
  await page.getByRole('checkbox', { name: 'Disclosure' }).check();
  await page.getByLabel('How this applied: disclosure').fill('Voluminous');
  await page.getByLabel('Issues in dispute').click();
  await expect(page.getByText(/has little detail/)).toBeVisible();
  await page.getByRole('button', { name: 'Write the draft' }).click();

  await expect(page.locator('.draft')).toContainText('Support application against a self-employed payor.');
  await expect(page.locator('.draft .blank').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve the draft' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Word document' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Copy the text' })).toHaveCount(0);

  for (;;) {
    const section = page.locator('.draft-section:has(.blank)').first();
    if (!(await section.count())) break;
    await expect(section.getByRole('checkbox')).toBeDisabled();
    await section.getByRole('button', { name: /^Edit/ }).click();
    const box = page.locator('.draft-section textarea');
    await box.fill((await box.inputValue()).replace(/\[fill in: [^\]]+\]/g, 'Written by the lawyer.'));
    await page.getByRole('button', { name: 'Save section' }).click();
  }
  for (const box of await page.locator('.draft-section').getByRole('checkbox').all()) await box.check();
  await page.getByLabel('I have reviewed the entire draft').check();
  await page.getByLabel('Lawyer’s name').fill('A. Lawyer');
  await page.getByRole('button', { name: 'Approve the draft' }).click();
  await expect(page.getByRole('heading', { name: 'Approved' })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Word document' }).click()]);
  expect(readFileSync(await download.path()).subarray(0, 2).toString()).toBe('PK');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Approved' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit The case and the issues' }).click();
  await page.locator('.draft-section textarea').fill('Changed afterwards.');
  await page.getByRole('button', { name: 'Save section' }).click();
  await expect(page.getByRole('heading', { name: 'Approval', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Word document' })).toHaveCount(0);
});

test('deadlines are calculated per certificate, confirmed, moved, done and exported', async ({ page }) => {
  await addCase(page, { reference: 'A-1', issue: '2026-02-05' });
  await expect(page.locator('.official-list')).toContainText('August 5, 2027');
  await page.getByRole('button', { name: /^Track \d+ deadlines/ }).click();
  await page.goto(workspace('deadlines'));
  const row = page.getByRole('region', { name: 'Deadlines' }).getByRole('row', { name: /First billing deadline/ });
  await expect(row).toContainText('Aug 5, 2027');
  await expect(row).toContainText('Not confirmed');

  // The certificate date was wrong: the saved dates are offered a move, not moved silently.
  await page.getByRole('link', { name: 'A-1' }).first().click();
  await page.getByRole('link', { name: 'Edit case' }).click();
  await page.getByLabel('Issue date').fill('2026-03-05');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('The certificate dates have changed')).toBeVisible();
  await page.getByRole('button', { name: /^Move them/ }).click();
  await page.goto(workspace('deadlines'));
  await expect(row).toContainText('Sep 5, 2027');
  await row.getByRole('button', { name: 'Matches certificate' }).click();
  await expect(row).toContainText('Confirmed');

  await page.getByRole('button', { name: 'Something happened on a file' }).click();
  const event = page.getByRole('form', { name: 'Work out a deadline from an event' });
  await event.getByLabel('What happened').selectOption({ label: 'LAO settled an account' });
  await event.getByLabel('On what date').fill('2026-12-01');
  await expect(event).toContainText('Request retroactive discretion by January 30, 2027.');
  await event.getByRole('button', { name: 'Track this deadline' }).click();

  await page.getByRole('button', { name: 'Add a deadline' }).click();
  const form = page.getByRole('form', { name: 'Add a deadline' });
  await form.getByRole('button', { name: 'Save deadline' }).click();
  await expect(form).toContainText('Say what is due.');
  await form.getByLabel('What is due').fill('Serve financial statement');
  await form.getByLabel('Date').fill('2020-01-10');
  await form.getByLabel('Case').selectOption({ label: 'A-1' });
  await form.getByRole('button', { name: 'Save deadline' }).click();
  const manual = page.getByRole('region', { name: 'Deadlines' }).getByRole('row', { name: /Serve financial statement/ });
  await expect(manual).toContainText('Overdue');
  await expect(page.getByRole('region', { name: 'Cases needing attention' })).toContainText('Serve financial statement was due');
  await manual.getByRole('button', { name: 'Mark done' }).click();
  await expect(manual).toHaveCount(0);

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download calendar file/ }).click()]);
  expect(readFileSync(await download.path(), 'utf8')).toContain('DTSTART;VALUE=DATE:20270905');
});

test('rules can be searched, and a change follows through to the review', async ({ page }) => {
  await loadDemo(page);
  await page.goto(workspace('rules'));
  await page.getByLabel('Search the rules').fill('voicemail');
  await expect(page.getByRole('region', { name: 'Rules' }).locator('tbody tr')).toHaveCount(1);
  await page.getByRole('link', { name: /Voicemail and unanswered/ }).click();
  await expect(page.getByRole('link', { name: /Billing tips for family lawyers/ })).toHaveAttribute('href', /^https:\/\/www\.legalaid\.on\.ca\//);
  await page.getByRole('button', { name: 'Mark for manual review' }).click();

  await page.goto(workspace('logs'));
  await page.getByRole('link', { name: /parenting motion/ }).click();
  await page.getByRole('button', { name: 'Open entry 5' }).click();
  const flag = page.getByRole('article', { name: 'Voicemail or unanswered call' });
  await expect(flag).toContainText('Potential compliance concern');
  await expect(flag).toContainText('marked for manual review');

  await page.goto(workspace('rules/docket-voicemail'));
  await page.getByRole('button', { name: 'Turn off this rule' }).click();
  await page.goto(workspace('logs'));
  await page.getByRole('link', { name: /parenting motion/ }).click();
  await page.getByRole('button', { name: 'Open entry 5' }).click();
  await expect(flag).toHaveCount(0);
});

test('the dashboard links to live work', async ({ page }) => {
  const errors = watchErrors(page);
  await loadDemo(page);
  await expect(page.locator('.figures')).toContainText('3Cases tracked'.slice(1));
  for (const name of ['Upcoming deadlines', 'Cases needing attention', 'Logs awaiting review', 'Requests in progress', 'Recent activity'])
    await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Work logs' }).getByText('Demonstration', { exact: true })).toBeVisible();
  await page.getByRole('region', { name: 'Work logs' }).getByRole('link', { name: /Demonstration log/ }).click();
  await expect(page.locator('.panel')).toBeVisible();
  expect(errors).toEqual([]);
});

test('two tabs stay in step', async ({ context }) => {
  const [a, b] = [await context.newPage(), await context.newPage()];
  await b.goto(workspace('cases'));
  await addCase(a, { reference: 'TAB-1' });
  await expect(b.getByRole('link', { name: 'TAB-1' })).toBeVisible();
});
