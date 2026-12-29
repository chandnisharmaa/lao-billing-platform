import type { Review } from '../analysis/analyse';
import { findBlanks } from '../analysis/blanks';
import { finalEntries, isEdited } from '../analysis/decisions';
import { formatDate, formatDateTime } from '../deadlines/dates';
import type { ClockTime, LogEntry, WorkLog } from '../domain/types';
import { cite, type RuleBook } from '../rules/rulebook';
import { toCsv } from './csv';
import { buildDocx, type DocBlock } from './docx';
import { buildXlsx, type SheetCell } from './xlsx';

const clock = (t: ClockTime | null) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h! % 12 || 12}:${String(m).padStart(2, '0')} ${h! < 12 ? 'a.m.' : 'p.m.'}`;
};
const money = (n: number | null) => (n === null ? '' : n.toFixed(2));

export interface ExportSummary {
  entries: LogEntry[];
  hours: number;
  amount: number;
  blanks: number;
  leftOut: number;
}

export function summarize(log: WorkLog): ExportSummary {
  const entries = finalEntries(log);
  return {
    entries,
    hours: Math.round(entries.reduce((n, e) => n + (e.current.kind === 'service' ? (e.current.hours ?? 0) : 0), 0) * 100) / 100,
    amount: Math.round(entries.reduce((n, e) => n + (e.current.kind === 'disbursement' ? (e.current.amount ?? 0) : 0), 0) * 100) / 100,
    blanks: entries.reduce((n, e) => n + findBlanks(e.current.description).length, 0),
    leftOut: log.entries.length - entries.length,
  };
}

/* The docket itself. It holds nothing about flags, decisions or notes, because it may go to LAO. */

export function docketCsv(log: WorkLog): string {
  const { entries } = summarize(log);
  const costs = entries.some((e) => e.current.amount !== null);
  return toCsv([
    ['Date', 'Person', 'Start', 'End', 'Hours', 'Description', ...(costs ? ['Amount'] : [])],
    ...entries.map(({ current: c }) => [c.date ?? c.dateText, c.timekeeper, clock(c.start), clock(c.end), c.hours, c.description, ...(costs ? [money(c.amount)] : [])]),
  ]);
}

export function docketXlsx(log: WorkLog) {
  const { entries } = summarize(log);
  const costs = entries.some((e) => e.current.amount !== null);
  const text = (value: string): SheetCell => (value ? { type: 'text', value } : null);
  return buildXlsx({
    name: log.name,
    columns: [
      { heading: 'Date', width: 12 }, { heading: 'Person', width: 14 }, { heading: 'Start', width: 12 }, { heading: 'End', width: 12 },
      { heading: 'Hours', width: 8 }, { heading: 'Description', width: 80 }, ...(costs ? [{ heading: 'Amount', width: 12 }] : []),
    ],
    rows: entries.map(({ current: c }) => [
      c.date ? { type: 'date', value: c.date } : text(c.dateText),
      text(c.timekeeper),
      text(clock(c.start)),
      text(clock(c.end)),
      c.hours === null ? null : { type: 'number', value: c.hours },
      text(c.description),
      ...(costs ? [c.amount === null ? null : ({ type: 'number', value: c.amount, money: true } as const)] : []),
    ]),
  });
}

export function docketDocx(log: WorkLog) {
  const { entries, hours, amount } = summarize(log);
  const services = entries.filter((e) => e.current.kind === 'service');
  const costs = entries.filter((e) => e.current.kind === 'disbursement');
  const blocks: DocBlock[] = [
    { type: 'title', text: 'Detailed docket' },
    {
      type: 'table',
      columns: [
        { heading: 'Date', width: 13 }, { heading: 'Person', width: 11 }, { heading: 'Start', width: 11 }, { heading: 'End', width: 11 },
        { heading: 'Description', width: 46 }, { heading: 'Hours', width: 8, right: true },
      ],
      rows: [
        ...services.map(({ current: c }) => [c.date ?? c.dateText, c.timekeeper, clock(c.start), clock(c.end), c.description, c.hours === null ? '' : String(c.hours)]),
        ['Total', '', '', '', '', String(hours)],
      ],
    },
  ];
  if (costs.length)
    blocks.push(
      { type: 'heading', text: 'Disbursements' },
      {
        type: 'table',
        columns: [{ heading: 'Date', width: 15 }, { heading: 'Description', width: 65 }, { heading: 'Amount', width: 20, right: true }],
        rows: [...costs.map(({ current: c }) => [c.date ?? c.dateText, c.description, money(c.amount)]), ['Total', '', money(amount)]],
      },
    );
  return buildDocx(blocks);
}

const LEVEL = { conflict: 'Confirmed rule conflict', concern: 'Potential compliance concern', suggestion: 'Documentation suggestion' };
const STATE = { open: 'Open', declined: 'Suggestion rejected', overridden: 'Overridden', resolved: 'Resolved' };

/** The lawyer's own record of the review: every flag, decision, note and change. Not for submission. */
export function reviewRecordDocx(log: WorkLog, review: Review, book: RuleBook, caseReference: string | null) {
  const byEntry = new Map(log.entries.map((e) => [e.id, e]));
  const describe = (e: LogEntry['current']) =>
    [e.date ?? (e.dateText || 'no date'), e.timekeeper, [clock(e.start), clock(e.end)].filter(Boolean).join(' to '), e.hours === null ? '' : `${e.hours} h`, e.amount === null ? '' : `$${money(e.amount)}`, e.description || 'no description']
      .filter(Boolean)
      .join(' | ');
  const blocks: DocBlock[] = [
    { type: 'title', text: 'Review record' },
    { type: 'note', text: 'For your own file. This record is not part of the docket and is not meant to be sent to LAO.' },
    {
      type: 'table',
      columns: [{ heading: 'Log', width: 30 }, { heading: log.name, width: 70 }],
      rows: [
        ['Original file', `${log.fileName}${log.sha256 ? `\nSHA-256 ${log.sha256}` : ''}`],
        ['Case', caseReference ?? 'Not linked'],
        ['Uploaded', formatDateTime(log.uploadedAt)],
        ['Review completed', log.reviewedAt ? formatDateTime(log.reviewedAt) : 'Not completed'],
        ['Open flags', String(review.open.total)],
      ],
    },
  ];
  if (log.note.trim()) blocks.push({ type: 'heading', text: 'Note on the log' }, { type: 'paragraph', text: log.note });
  blocks.push({ type: 'heading', text: 'Flags' });
  if (!review.items.length) blocks.push({ type: 'paragraph', text: 'No flags were raised.' });
  for (const { finding, state, decision } of review.items) {
    const entry = finding.entryId ? byEntry.get(finding.entryId) : undefined;
    const references = finding.ruleIds.map((id) => book.get(id)).filter((r) => r !== undefined).map((r) => (r.sources[0] ? `${cite(r.sources[0]).title}, ${cite(r.sources[0]).locator}` : r.name));
    blocks.push(
      { type: 'subheading', text: `${entry ? `Entry ${entry.position}` : 'Whole log'}: ${finding.issue}` },
      { type: 'note', text: `${LEVEL[finding.level]}. ${finding.confidence[0]!.toUpperCase()}${finding.confidence.slice(1)} confidence. ${STATE[state]}${decision?.note ? `: ${decision.note}` : ''}` },
      { type: 'paragraph', text: `${entry ? `Original entry: ${describe(entry.original)}\n` : ''}${finding.why}\nLAO reference: ${references.join('; ') || 'none recorded'}` },
    );
  }
  const touched = log.entries.filter((e) => isEdited(e) || e.excluded || e.note.trim());
  if (touched.length) {
    blocks.push({ type: 'heading', text: 'Changed entries and notes' });
    for (const e of touched)
      blocks.push(
        { type: 'subheading', text: `Entry ${e.position}` },
        {
          type: 'paragraph',
          text: [`Original: ${describe(e.original)}`, isEdited(e) ? `Reviewed: ${describe(e.current)}` : '', e.excluded ? 'Left out of the reviewed log' : '', e.note.trim() ? `Note: ${e.note}` : ''].filter(Boolean).join('\n'),
        },
      );
  }
  blocks.push(
    { type: 'heading', text: 'History' },
    { type: 'table', columns: [{ heading: 'When', width: 30 }, { heading: 'What', width: 70 }], rows: log.history.map((h) => [formatDateTime(h.at), h.text]) },
  );
  return buildDocx(blocks, { footer: `${log.name}, exported ${formatDate(new Date().toISOString().slice(0, 10))}` });
}
