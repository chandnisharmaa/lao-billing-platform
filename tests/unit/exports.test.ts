import { describe, expect, it } from 'vitest';
import { reviewLog } from '../../src/analysis/analyse';
import * as D from '../../src/analysis/decisions';
import { extractDocument } from '../../src/documents/extract';
import { defaultOptions, planTables, readDocument } from '../../src/documents/entries';
import { toCsv } from '../../src/exports/csv';
import { safeFileName } from '../../src/exports/download';
import { docketCsv, docketDocx, docketXlsx, reviewRecordDocx, summarize } from '../../src/exports/logExport';
import { RuleBook } from '../../src/rules/rulebook';
import { around, makeLog } from '../helpers';

const log = () =>
  makeLog([
    { date: '2026-10-09', start: '09:30', end: '11:00', hours: 1.5, description: 'Attend motion before Justice Côté; “without notice”, adjourned & costs < $500' },
    { date: '2026-10-02', hours: 0.1, description: '=SUM(A1:A9) looks like a formula' },
    { date: '2026-10-12', hours: 0.2, description: 'Duplicate line' },
    { date: '2026-10-12', hours: null, amount: 24.5, kind: 'disbursement', description: 'Courier to court' },
  ]);

async function readBack(bytes: Uint8Array, name: string) {
  const doc = await extractDocument(bytes, name);
  const plans = planTables(doc);
  return readDocument(doc, plans, defaultOptions(doc, plans)).entries.map((e) => e.fields);
}

describe('the exported docket', () => {
  it.each(['csv', 'xlsx', 'docx'])('reads back from %s with the reviewed values', async (kind) => {
    let reviewed = D.setSorted(D.setExcluded(log(), 'e3', true), true);
    reviewed = D.editEntry(reviewed, 'e2', { description: 'Review pension statement' });
    const bytes = kind === 'csv' ? new TextEncoder().encode(docketCsv(reviewed)) : kind === 'xlsx' ? docketXlsx(reviewed) : docketDocx(reviewed);
    const rows = await readBack(bytes, `docket.${kind}`);
    const services = rows.filter((r) => r.kind === 'service').map((r) => [r.date, r.start, r.end, r.hours, r.description]);
    expect(services).toEqual([
      ['2026-10-02', null, null, 0.1, 'Review pension statement'],
      ['2026-10-09', '09:30', '11:00', 1.5, 'Attend motion before Justice Côté; “without notice”, adjourned & costs < $500'],
    ]);
  });

  it('carries no flags, decisions or notes', () => {
    let l = D.setEntryNote(log(), 'e1', 'PRIVATE NOTE');
    const { items } = reviewLog(l, around());
    l = D.override(l, items[0]!.finding, 'PRIVATE REASON');
    const text = docketCsv(l) + new TextDecoder().decode(docketXlsx(l)) + new TextDecoder().decode(docketDocx(l));
    expect(text).not.toMatch(/PRIVATE/);
  });

  it('totals what is exported and counts what is unfinished', () => {
    const l = D.setExcluded(D.editEntry(log(), 'e2', { description: 'Letter to [fill in: who]' }), 'e3', true);
    expect(summarize(l)).toMatchObject({ hours: 1.6, amount: 24.5, blanks: 1, leftOut: 1 });
  });

  it('cannot run as a spreadsheet formula', () => {
    expect(toCsv([['=1+1', '+a', '-b', '@x', '-5', 'a,"b"']])).toBe('\uFEFF\'=1+1,\'+a,\'-b,\'@x,-5,"a,""b"""\r\n');
  });
});

describe('the review record', () => {
  it('holds the original, the decision and the reason', async () => {
    let l = log();
    const { items } = reviewLog(l, around());
    const order = items.find((i) => i.finding.checkId === 'order')!;
    l = D.override(l, order.finding, 'Grouped by motion on purpose');
    const doc = await extractDocument(reviewRecordDocx(l, reviewLog(l, around()), new RuleBook(), '2025-0148'), 'record.docx');
    const text = doc.lines.map((line) => line.text).join('\n');
    expect(text).toContain('Grouped by motion on purpose');
    expect(text).toContain('Legal Aid Services Rules, s. 63(1)(a), p. 41');
    expect(text).toContain('not meant to be sent to LAO');
  });
});

it('makes safe file names', () => {
  expect(safeFileName('Smith/Jones: "March" *docket*.csv')).toBe('Smith-Jones- -March- -docket-.csv');
});
