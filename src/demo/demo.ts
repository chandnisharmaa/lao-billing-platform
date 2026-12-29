import { blankCase } from '../cases/cases';
import { extractCsv } from '../documents/csv';
import { defaultOptions, planTables, readDocument } from '../documents/entries';
import { fingerprint } from '../documents/extract';
import { createWorkLog } from '../documents/importLog';
import { addDays, addMonths, today } from '../deadlines/dates';
import { certificateDeadlines, toDeadline } from '../deadlines/official';
import type { CaseRecord, Deadline } from '../domain/types';
import { toCsv } from '../exports/csv';
import { newId, store } from '../persistence/store';
import { newRequest, setAnswers } from '../requests/requests';
import { RuleBook } from '../rules/rulebook';

/**
 * Invented records that show the workspace in use. Dates are set around today so statuses look
 * natural. Everything is marked as a demonstration, and the logs go through the same import as
 * a real file.
 */

type Line = [daysAgo: number, start: string, end: string, hours: number | string, description: string, amount?: string];

const LOG_ONE: Line[] = [
  [40, '9:30 am', '10:42 am', 1.2, 'Meet with client to review draft financial statement and list missing disclosure'],
  [40, '', '', 0.1, 'Email to opposing counsel enclosing disclosure request'],
  [38, '', '', 0.4, 'Letter to counsel'],
  [36, '1:15 pm', '3:03 pm', 1.8, 'Draft affidavit on parenting time motion, responding to allegations about missed exchanges'],
  [34, '', '', 0.1, 'Voicemail left for client'],
  [33, '10:00 am', '11:30 am', 2.1, 'Prepare case conference brief on interim parenting schedule and disclosure'],
  [31, '', '', 1.5, 'Review school and medical records, 46 pages, for parenting motion'],
  [29, '9:30 am', '4:00 pm', 6.5, 'Attend motion for temporary parenting time; argued, decision reserved'],
  [28, '', '', 0.25, 'Telephone call with client re: outcome of motion'],
  [26, '', '', 0.3, 'Review endorsement on parenting motion and report to client'],
  [26, '', '', 0.3, 'Review endorsement on parenting motion and report to client'],
  [22, '', '', 0.4, 'Photocopying motion record'],
  [21, '8:15 am', '9:27 am', 1.2, 'Travel to court for case conference'],
  [21, '9:30 am', '11:00 am', 1.5, 'Attend court'],
  [18, '2:00 pm', '5:12 pm', 3.2, 'Trial prep'],
  [15, '', '', '', 'Parking at courthouse', '18.00'],
];

const LOG_TWO: Line[] = [
  [75, '10:00 am', '11:06 am', 1.1, 'Meet with client to complete support application and gather income documents'],
  [73, '', '', 0.3, 'Email to client listing three years of income documents still needed'],
  [70, '1:30 pm', '3:00 pm', 1.5, 'Draft application for child support and affidavit of income'],
  [66, '', '', 0.2, 'Review respondent’s answer on income'],
];

async function demoLog(name: string, fileName: string, lines: Line[], caseId: string, now: string) {
  const text = toCsv([
    ['Demonstration docket. Invented entries, not a real file.'],
    ['Date', 'Lawyer', 'From', 'To', 'Hours', 'Description', 'Amount'],
    ...lines.map(([ago, start, end, hours, description, amount]) => [addDays(now, -ago), 'AB', start, end, String(hours), description, amount ?? '']),
  ]);
  const bytes = new TextEncoder().encode(text);
  const doc = extractCsv(bytes);
  const plans = planTables(doc);
  return createWorkLog(doc, readDocument(doc, plans, defaultOptions(doc, plans)), {
    id: newId(),
    name,
    file: { name: fileName, type: 'text/csv', bytes },
    sha256: await fingerprint(bytes),
    caseId,
    keepOriginal: true,
    isDemo: true,
  });
}

export async function loadDemo(): Promise<void> {
  const now = today();
  const at = new Date().toISOString();
  const make = (patch: Partial<CaseRecord>): CaseRecord => ({ ...blankCase(newId()), isDemo: true, createdAt: at, updatedAt: at, ...patch });
  const parenting = make({
    reference: 'DEMO-101',
    matterType: 'Decision-making responsibility and parenting time',
    certificateNumber: 'Demonstration',
    issueDate: addDays(addMonths(now, -18), 24),
    effectiveDate: addDays(addMonths(now, -18), 24),
    acknowledgedDate: addDays(addMonths(now, -18), 33),
    authorizedHours: 36,
    hoursUsed: 33.4,
    travel: 'not-authorized',
  });
  const support = make({
    reference: 'DEMO-102',
    matterType: 'Child support',
    certificateNumber: 'Demonstration',
    issueDate: addMonths(now, -5),
    effectiveDate: addMonths(now, -5),
    acknowledgedDate: addDays(addMonths(now, -5), 6),
    authorizedHours: 25,
    hoursUsed: 8.2,
  });
  const protection = make({
    reference: 'DEMO-103',
    area: 'child-protection',
    matterType: 'Supervision order',
    certificateNumber: 'Demonstration',
    issueDate: addMonths(now, -33),
    effectiveDate: addMonths(now, -33),
    acknowledgedDate: addDays(addMonths(now, -33), 4),
    authorizedHours: 24,
    hoursUsed: 27.6,
  });
  const cases = [parenting, support, protection];

  const [one, two] = await Promise.all([
    demoLog('Demonstration log, parenting motion', 'demonstration-log.csv', LOG_ONE, parenting.id, now),
    demoLog('Demonstration log, support application', 'demonstration-log-2.csv', LOG_TWO, support.id, now),
  ]);
  two.log.status = 'reviewed';
  two.log.reviewedAt = at;

  const book = new RuleBook(store.getState().ruleEdits);
  const { defaultReminderDays } = store.getState().settings;
  const deadlines: Deadline[] = cases.flatMap((c) =>
    certificateDeadlines(c, book)
      // Earlier years are shown as billed, so the demonstration is not a wall of overdue dates.
      .filter((o) => o.date >= addDays(now, -20) || o.kind.startsWith('billing'))
      .map((o) => ({ ...toDeadline(o, newId(), c, defaultReminderDays), confirmed: o.date < now, completedAt: o.date < now ? at : null })),
  );
  deadlines.push({
    id: newId(), caseId: support.id, title: 'Serve reply to the answer', date: addDays(now, 9), origin: 'manual', basis: '', confirmed: true, completedAt: null,
    reminderDays: [7, 2], notes: 'Demonstration date entered by hand', isDemo: true, createdAt: at,
  });

  const request = setAnswers(newRequest(newId(), protection), {
    route: 'discretion',
    hoursRequested: 3.6,
    authorizationsSought: 'yes',
    narrative: 'Protection application in which a supervision order is sought. The client is the child’s parent.',
    issues: 'Terms of supervision and the client’s access to services.',
    factors: [{ factorId: 'disclosure', detail: 'The Society’s file arrived in two parts, 380 pages in total, the second after the first conference. Both had to be compared with the affidavits.' }],
    completed: [{ id: newId(), task: 'Reviewing the Society’s file', hours: 3.6, reason: '' }],
  });
  request.title = 'Demonstration request, DEMO-103';

  await store.putMany({ cases, logs: [one.log, two.log], deadlines, requests: [request] }, [one.stored!, two.stored!]);
  store.record('Demonstration data loaded', '#/dashboard', true);
}
