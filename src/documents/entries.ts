import type { EntryFields } from '../domain/types';
import { headerScore, inferRoles, type ColumnRole } from './headers';
import type { ExtractedDocument, Grid, GridRow, TextLine } from './types';
import {
  TOTAL_ROW,
  inferDateOrder,
  isDateCell,
  matchDate,
  parseAmount,
  parseHours,
  parseTimePair,
  parseTimeRange,
  type DateOrder,
} from './values';

/** Turns extracted rows or lines into docket entries. Pure functions: no storage, no interface. */

export const MAX_ENTRIES = 5000;

export interface TablePlan {
  grid: Grid;
  headerRow: number | null;
  roles: ColumnRole[];
  include: boolean;
}

export interface ReadingOptions {
  dateOrder: DateOrder;
  /** Year for dates written without one, supplied by the lawyer. */
  year: number | null;
  /** Repeat the date above when a row leaves it blank. */
  repeatDates: boolean;
  /** Rows the reader set aside that the lawyer wants kept, by row key. */
  keepRows: string[];
}

export interface DraftEntry {
  fields: EntryFields;
  page?: number;
  row: number;
  text: string;
}

export interface SetAside {
  key: string;
  row: number;
  page?: number;
  text: string;
  reason: string;
}

export interface Reading {
  entries: DraftEntry[];
  setAside: SetAside[];
  /** Conditions the lawyer should settle before relying on the result. */
  ambiguousDates: number;
  missingYears: number;
  blankDates: number;
  assumedAfternoon: number;
  truncated: boolean;
  /** Progress through dates written without a year. */
  lastMonth: number | null;
  yearsOn: number;
}

/* --------------------------------------------------------------- tables */

export function planTables(doc: ExtractedDocument): TablePlan[] {
  const plans = doc.grids.map((grid) => {
    const headerRow = findHeader(grid.rows) ?? unfamiliarHeader(grid.rows);
    const body = grid.rows.slice(headerRow === null ? 0 : headerRow + 1).map((r) => r.cells);
    const roles = inferRoles(headerRow === null ? null : grid.rows[headerRow]!.cells, body);
    return { grid, headerRow, roles, include: false };
  });
  // A second table with no heading of its own usually continues the first.
  for (let i = 1; i < plans.length; i += 1) {
    const [previous, plan] = [plans[i - 1]!, plans[i]!];
    if (plan.headerRow === null && previous.headerRow !== null && plan.roles.length === previous.roles.length) plan.roles = [...previous.roles];
  }
  plans.forEach((p) => (p.include = usable(p.roles)));
  // Beside a docket, a table with no dates at all is a fee summary or a claim form.
  const dated = (p: TablePlan) => {
    const at = p.roles.indexOf('date');
    return at >= 0 && p.grid.rows.some((r, i) => i !== p.headerRow && isDateCell(r.cells[at] ?? ''));
  };
  if (plans.some((p) => p.include && dated(p))) plans.filter((p) => !dated(p)).forEach((p) => (p.include = false));
  return plans;
}

export function usable(roles: ColumnRole[]): boolean {
  return roles.includes('description') && (roles.includes('date') || roles.includes('hours'));
}

function findHeader(rows: GridRow[]): number | null {
  let best: { i: number; score: number } | null = null;
  rows.slice(0, 25).forEach((row, i) => {
    const score = headerScore(row.cells);
    if (score >= 2 && (!best || score > best.score)) best = { i, score };
  });
  return (best as { i: number } | null)?.i ?? null;
}

/** A first row of labels in words we don't know, above a column that is otherwise all dates. */
function unfamiliarHeader(rows: GridRow[]): number | null {
  const first = rows.findIndex((r) => r.cells.filter(Boolean).length >= 2);
  if (first < 0 || rows.length < first + 3) return null;
  const labels = rows[first]!.cells;
  if (labels.some((c) => /\d/.test(c) || c.length > 40)) return null;
  const roles = inferRoles(null, rows.slice(first + 1).map((r) => r.cells));
  return roles.includes('date') && labels[roles.indexOf('date')] ? first : null;
}

export function defaultOptions(doc: ExtractedDocument, plans: TablePlan[]): ReadingOptions {
  const dates = plans.some((p) => p.include)
    ? plans.filter((p) => p.include).flatMap((p) => p.grid.rows.map((r) => r.cells[p.roles.indexOf('date')] ?? ''))
    : doc.lines.map((l) => l.text);
  return { dateOrder: inferDateOrder(dates)?.order ?? 'month-first', year: null, repeatDates: false, keepRows: [] };
}

const emptyFields = (): EntryFields => ({
  date: null, dateText: '', start: null, end: null, hours: null, hoursText: '', timekeeper: '', description: '', amount: null, kind: 'service',
});

export function readDocument(doc: ExtractedDocument, plans: TablePlan[], options: ReadingOptions): Reading {
  const reading: Reading = {
    entries: [], setAside: [], ambiguousDates: 0, missingYears: 0, blankDates: 0, assumedAfternoon: 0, truncated: false, lastMonth: null, yearsOn: 0,
  };
  const active = plans.filter((p) => p.include);
  if (active.length) active.forEach((p) => readTable(p, plans.indexOf(p), options, reading));
  else readLines(doc.lines, options, reading);
  for (const line of active.length ? (doc.outside ?? []) : []) {
    const key = `outside:${line.number}`;
    if (options.keepRows.includes(key)) readLines([line], { ...options, keepRows: [`line:${line.number}`] }, reading);
    else reading.setAside.push({ key, row: line.number, ...(line.page ? { page: line.page } : {}), text: line.text, reason: 'Outside the docket table' });
  }
  if (reading.entries.length > MAX_ENTRIES) {
    reading.entries.length = MAX_ENTRIES;
    reading.truncated = true;
  }
  return reading;
}

/** PCLaw prints "Lawyer: 53 1.00 Hrs X 290.00" in front of every explanation. It repeats other columns. */
/** PCLaw prints a lawyer as "53 53 - MATTHEW EXAMPLE". */
const REPEATED_CODE = /^(\d+) \1 ?- ?/;
const BILLING_PREFIX = /^Lawyer: \d+ [\d.]+ Hrs X [\d.,]+\s*/i;

function applyDate(fields: EntryFields, text: string, options: ReadingOptions, reading: Reading) {
  fields.dateText = text;
  const match = matchDate(text, { order: options.dateOrder, year: options.year });
  if (!match) return;
  fields.date = match.date;
  if (match.ambiguous) reading.ambiguousDates += 1;
  if (match.missingYear) reading.missingYears += 1;
  if (match.missingYear && match.date && options.year) {
    // "Dec 19" then "Jan 8" has passed into a new year. A jump back the other way returns.
    const month = Number(match.date.slice(5, 7));
    const from = reading.lastMonth;
    if (from && from - month >= 6) reading.yearsOn += 1;
    else if (from && month - from >= 6 && reading.yearsOn > 0) reading.yearsOn -= 1;
    reading.lastMonth = month;
    if (reading.yearsOn) fields.date = matchDate(text, { order: options.dateOrder, year: options.year + reading.yearsOn })?.date ?? null;
  }
}

function readTable(plan: TablePlan, tableIndex: number, options: ReadingOptions, reading: Reading) {
  const at = (row: GridRow, role: ColumnRole) => {
    // Several lawyers can each have an hours column, with one filled in on each row.
    const i = plan.roles.findIndex((r, n) => r === role && (row.cells[n] ?? '').trim() !== '');
    return i < 0 ? '' : row.cells[i]!.trim();
  };
  const header = plan.headerRow === null ? null : plan.grid.rows[plan.headerRow]!.cells.join('|').toLowerCase();
  let lastDate = '';
  let previous: DraftEntry | null = null;
  let lastRow = -1;

  plan.grid.rows.forEach((row, i) => {
    if (plan.headerRow !== null && i <= plan.headerRow) return;
    const joined = row.cells.filter(Boolean).join(' ');
    if (!joined) return;
    if (header !== null && row.cells.join('|').toLowerCase() === header) return;

    const key = `${tableIndex}:${row.number}`;
    const dateText = at(row, 'date');
    const description = at(row, 'description').replace(BILLING_PREFIX, '');
    const hoursText = at(row, 'hours');
    const range = plan.roles.includes('range') ? parseTimeRange(at(row, 'range')) : parseTimePair(at(row, 'start'), at(row, 'end'));
    const amount = parseAmount(at(row, 'amount'));
    // Words in the hours column are not a time. A number that will not parse still is one, and gets flagged.
    const hasTime = /\d/.test(hoursText) || range.start !== null || range.end !== null;
    const kept = options.keepRows.includes(key);
    const setAside = (reason: string) =>
      reading.setAside.push({ key, row: row.number, ...(row.page ? { page: row.page } : {}), text: joined, reason });

    if (!kept) {
      const first = row.cells.find(Boolean) ?? '';
      if (!isDateCell(dateText) && (TOTAL_ROW.test(first) || TOTAL_ROW.test(description))) return setAside('Looks like a total');
      if (!/\d/.test(dateText) && !hasTime && amount === null) {
        // Only straight after its entry. Words further on belong to something else.
        const next = lastRow === i - 1 && (row.page ?? 0) - (previous?.page ?? 0) <= 1;
        if (plan.grid.wraps && previous && next && description && !dateText) {
          lastRow = i;
          previous.fields.description = `${previous.fields.description} ${description}`.trim();
          previous.text += ` ${joined}`;
          return undefined;
        }
        return setAside('No date, time or hours');
      }
      if (!dateText && !description && at(row, 'timekeeper') === '') return setAside('Looks like a total');
      if (!description && !hasTime && amount === null && !matchDate(dateText, { order: options.dateOrder, year: 2000 }))
        return setAside('Not readable as an entry');
    }

    const fields = emptyFields();
    if (dateText) {
      applyDate(fields, dateText, options, reading);
      lastDate = dateText;
    } else {
      reading.blankDates += 1;
      if (options.repeatDates && lastDate) applyDate(fields, lastDate, options, { ...reading });
    }
    const parsed = parseHours(hoursText);
    Object.assign(fields, {
      description,
      hours: parsed.hours,
      hoursText,
      start: range.start,
      end: range.end,
      timekeeper: at(row, 'timekeeper').replace(REPEATED_CODE, ''),
      amount,
      kind: !hasTime && amount !== null ? 'disbursement' : 'service',
    } satisfies Partial<EntryFields>);
    if (range.assumedAfternoon) reading.assumedAfternoon += 1;
    previous = { fields, row: row.number, ...(row.page ? { page: row.page } : {}), text: joined };
    lastRow = i;
    reading.entries.push(previous);
    return undefined;
  });
}

/* --------------------------------------------------------- running text */

const TRAILING_AMOUNT = /\s+\$?\d{1,3}(?:,\d{3})*\.\d{2}\s*$|\s+\$\d+(?:\.\d{2})?\s*$/;
const TRAILING_HOURS = /[\s([–—-]+(\d{1,2}(?:\.\d{1,2})?|\.\d{1,2})\s*(h|hrs?\.?|hours?)?\s*[)\]]?\.?\s*$/i;
const TRAILING_DURATION = /[\s([–—-]+(\d+\s*(?:hrs?|hours?|h)\s*(?:and\s*)?\d{1,2}\s*(?:mins?|minutes?|m)|\d{1,3}\s*(?:mins?|minutes?))\s*[)\]]?\.?\s*$/i;
const CLOCK = String.raw`\d{1,2}(?:[:h]\d{2})?\s*(?:[ap]\.?\s?m\.?)?`;
const RANGE = new RegExp(String.raw`[([]?\s*(\d{1,2}[:h]\d{2}\s*(?:[ap]\.?\s?m\.?)?|\d{1,2}\s*[ap]\.?\s?m\.?)\s*(?:-|–|—|to|until|\s)\s*(${CLOCK})\s*[)\]]?`, 'i');

/** Matches a pattern against the end of a line only, so that no line can be long enough to stall it. */
function atEnd(pattern: RegExp, text: string): RegExpExecArray | null {
  const from = Math.max(0, text.length - 60);
  const match = pattern.exec(text.slice(from));
  if (match) match.index += from;
  return match;
}

/** One docket line with no table: date first, then the work, then times and hours. */
export function readLine(rest: string): Pick<EntryFields, 'description' | 'hours' | 'hoursText' | 'start' | 'end' | 'timekeeper' | 'amount'> & { assumed: boolean } {
  let text = rest.replace(/\t/g, '  ').trim();
  let amount: number | null = null;
  const money = atEnd(TRAILING_AMOUNT, text);
  // "1.40" on its own is hours. A second number before it makes it a dollar amount.
  if (money && (money[0].includes('$') || atEnd(TRAILING_HOURS, text.slice(0, money.index)))) {
    amount = parseAmount(money[0]);
    text = text.slice(0, money.index).trim();
  }
  let hoursText = '';
  const duration = atEnd(TRAILING_DURATION, text);
  const hours = duration ?? atEnd(TRAILING_HOURS, text);
  if (hours && (duration || hours[2] || hours[1]!.includes('.') || RANGE.test(text.slice(0, hours.index)))) {
    hoursText = duration ? duration[1]! : `${hours[1]}${hours[2] ? ` ${hours[2]}` : ''}`;
    text = text.slice(0, hours.index).trim();
  }
  let start = null;
  let end = null;
  let assumed = false;
  const range = RANGE.exec(text);
  if (range) {
    const parsed = parseTimeRange(`${range[1]} - ${range[2]}`);
    if (parsed.start && parsed.end) {
      ({ start, end } = parsed);
      assumed = parsed.assumedAfternoon;
      text = `${text.slice(0, range.index)} ${text.slice(range.index + range[0].length)}`;
    }
  }
  let timekeeper = '';
  text = text.replace(/\s+(\d{5,8})\s*$/, (_, id: string) => {
    timekeeper = id;
    return '';
  });
  const description = text.replace(/\s+/g, ' ').replace(/^[\s:;,.–—-]+|[\s:;,–—-]+$/g, '');
  return { description, hours: parseHours(hoursText).hours, hoursText, start, end, timekeeper, amount, assumed };
}

function readLines(lines: TextLine[], options: ReadingOptions, reading: Reading) {
  let heading: string | null = null;
  let previous: DraftEntry | null = null;
  for (const line of lines) {
    const text = line.text.replace(/^[•·▪*-]\s+/, '');
    const place = { row: line.number, ...(line.page ? { page: line.page } : {}) };
    const key = `line:${line.number}`;
    const match = matchDate(text, { order: options.dateOrder, year: options.year });
    const rest = match ? text.trim().slice(match.text.length) : text;
    if (match && !rest.replace(/[\s:;,.–—-]/g, '')) {
      heading = match.text;
      previous = null;
      continue;
    }
    const parsed = readLine(rest);
    const hasTime = parsed.hoursText !== '' || parsed.start !== null;
    if (TOTAL_ROW.test(text) && !options.keepRows.includes(key)) {
      reading.setAside.push({ key, ...place, text, reason: 'Looks like a total' });
      previous = null;
      continue;
    }
    if (!match && !(heading && hasTime)) {
      if (previous) {
        // The rest of a wrapped line. Its hours, if any, belong to the entry it continues.
        const joined = readLine(`${previous.text.slice(previous.fields.dateText.length)} ${text}`);
        previous.text += ` ${text}`;
        const { assumed, ...fields } = joined;
        Object.assign(previous.fields, fields);
        if (assumed) reading.assumedAfternoon += 1;
      } else if (options.keepRows.includes(key)) {
        reading.entries.push({ fields: { ...emptyFields(), description: text }, ...place, text });
      } else reading.setAside.push({ key, ...place, text, reason: 'No date, time or hours' });
      continue;
    }
    const fields = emptyFields();
    applyDate(fields, match ? match.text : heading!, options, match ? reading : { ...reading });
    const { assumed, ...found } = parsed;
    Object.assign(fields, found, { kind: !hasTime && found.amount !== null ? 'disbursement' : 'service' });
    if (assumed) reading.assumedAfternoon += 1;
    const entry: DraftEntry = { fields, ...place, text };
    reading.entries.push(entry);
    previous = match ? entry : null;
  }
}
