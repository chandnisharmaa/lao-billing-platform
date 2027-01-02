import type { ClockTime, ISODate } from '../domain/types';
import { isRealDate, toISO } from '../deadlines/dates';

/* ---------------------------------------------------------------- dates */

export type DateOrder = 'month-first' | 'day-first';

export interface DateOptions {
  order: DateOrder;
  /** Used only when the document leaves the year out and the lawyer has supplied it. */
  year?: number | null;
}

const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const WEEKDAY = '(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\\.?,?\\s+)?';

const ISO_LIKE = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/;
/** 20260305, as some billing programs print it. */
const COMPACT = /^((?:19|20)\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?!\d)/;
const NUMERIC = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/;
const MONTH_DAY = new RegExp(`^${WEEKDAY}${MONTH}[\\s-]*(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:[\\s,/-]+['’]?(\\d{4}|\\d{2})(?!\\d|[:.]\\d))?`, 'i');
const DAY_MONTH = new RegExp(`^${WEEKDAY}(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+(?:of\\s+)?${MONTH}(?:[\\s,/-]+['’]?(\\d{4}|\\d{2})(?!\\d|[:.]\\d))?`, 'i');

export interface DateMatch {
  date: ISODate | null;
  /** The matched text. */
  text: string;
  /** Set when the text is a date but a year is missing. */
  missingYear?: boolean;
  /** Numeric dates whose order cannot be told from this value alone. */
  ambiguous?: boolean;
}

function fullYear(y: string): number {
  // Nobody docketed time in 2091.
  return y.length === 2 ? Number(y) + (Number(y) >= 70 ? 1900 : 2000) : Number(y);
}

function build(y: number, m: number, d: number): ISODate | null {
  return isRealDate(y, m, d) ? toISO(y, m, d) : null;
}

/** Reads a date at the start of the text, or null when there is none. */
export function matchDate(input: string, options: DateOptions): DateMatch | null {
  const text = input.trim();
  let m = ISO_LIKE.exec(text) ?? COMPACT.exec(text);
  if (m) return { date: build(Number(m[1]), Number(m[2]), Number(m[3])), text: m[0] };
  m = NUMERIC.exec(text);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a > 31 || b > 31 || (a > 12 && b > 12)) return null;
    const order: DateOrder = a > 12 ? 'day-first' : b > 12 ? 'month-first' : options.order;
    const [month, day] = order === 'month-first' ? [a, b] : [b, a];
    return { date: build(fullYear(m[3]!), month, day), text: m[0], ambiguous: a <= 12 && b <= 12 && a !== b };
  }
  const named = MONTH_DAY.exec(text);
  const reversed = named ? null : DAY_MONTH.exec(text);
  const hit = named ?? reversed;
  if (!hit) return null;
  const month = MONTH_NAMES.indexOf((named ? named[1]! : reversed![2]!).slice(0, 3).toLowerCase()) + 1;
  const day = Number(named ? named[2] : reversed![1]);
  const yearText = hit[3];
  const year = yearText ? fullYear(yearText) : options.year;
  if (!year) return { date: null, text: hit[0], missingYear: true };
  return { date: build(year, month, day), text: hit[0], missingYear: !yearText };
}

/** True only when the whole cell is a date, allowing a trailing time of day. */
export function isDateCell(text: string): boolean {
  const match = matchDate(text, { order: 'month-first', year: 2000 });
  if (!match) return false;
  const rest = text.trim().slice(match.text.length).trim();
  return /^[,.]?$/.test(rest) || /^[T,]?\s*\d{1,2}:\d{2}(:\d{2})?(\.\d+)?\s*([ap]\.?m\.?|Z)?$/i.test(rest);
}

/** Works out whether 03/04/2026 is March or April from the other dates in the document. */
export function inferDateOrder(values: string[]): { order: DateOrder; certain: boolean } | null {
  const pairs = values
    .map((v) => NUMERIC.exec(v.trim()))
    .filter((m) => m !== null)
    .map((m) => ({ a: Number(m[1]), b: Number(m[2]), y: fullYear(m[3]!) }));
  if (!pairs.length) return null;
  if (pairs.some((p) => p.a > 12 && p.b <= 12)) return { order: 'day-first', certain: true };
  if (pairs.some((p) => p.b > 12 && p.a <= 12)) return { order: 'month-first', certain: true };
  if (pairs.every((p) => p.a === p.b)) return { order: 'month-first', certain: true };
  // Dockets are usually chronological, so prefer the order with fewer steps backwards.
  const backwards = (key: (p: (typeof pairs)[number]) => number) =>
    pairs.slice(1).filter((p, i) => key(p) < key(pairs[i]!)).length;
  const monthFirst = backwards((p) => p.y * 400 + p.a * 32 + p.b);
  const dayFirst = backwards((p) => p.y * 400 + p.b * 32 + p.a);
  return { order: dayFirst < monthFirst ? 'day-first' : 'month-first', certain: false };
}

/* ---------------------------------------------------------------- times */

interface RawTime {
  h: number;
  m: number;
  meridiem: 'a' | 'p' | null;
  leadingZero: boolean;
}

const TIME_TOKEN = /(?<![\d.:$])(\d{1,2})(?:[:h](\d{2}))?(?::\d{2})?\s*([ap])\.?\s?m\b\.?|(?<![\d.:$])(\d{1,2})[:h](\d{2})(?::\d{2})?(?!\d)/gi;

function readTokens(text: string): RawTime[] {
  return [...text.matchAll(TIME_TOKEN)]
    .map((m) => ({
      h: Number(m[1] ?? m[4]),
      m: Number(m[2] ?? m[5] ?? 0),
      meridiem: (m[3]?.toLowerCase() as 'a' | 'p' | undefined) ?? null,
      leadingZero: (m[1] ?? m[4])!.startsWith('0'),
    }))
    .filter((t) => t.h <= 24 && t.m < 60 && (!t.meridiem || (t.h >= 1 && t.h <= 12)));
}

const minutesOf = (t: { h: number; m: number }) => t.h * 60 + t.m;
const clock = (minutes: number): ClockTime =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export function toMinutes(time: ClockTime): number {
  const [h, m] = time.split(':').map(Number);
  return h! * 60 + m!;
}

export interface TimeReading {
  time: ClockTime | null;
  /** True when "1:30" with no a.m. or p.m. was read as the afternoon. */
  assumedAfternoon: boolean;
}

function resolve(t: RawTime): { minutes: number; assumed: boolean } {
  if (t.meridiem) return { minutes: minutesOf({ h: (t.h % 12) + (t.meridiem === 'p' ? 12 : 0), m: t.m }), assumed: false };
  if (t.h >= 1 && t.h <= 6 && !t.leadingZero) return { minutes: minutesOf(t) + 720, assumed: true };
  return { minutes: minutesOf(t), assumed: false };
}

export function parseTime(text: string): TimeReading {
  const fourDigit = /^\s*([01]\d|2[0-3])([0-5]\d)\s*(?:h|hrs?)?\s*$/i.exec(text);
  if (fourDigit) return { time: `${fourDigit[1]}:${fourDigit[2]}`, assumedAfternoon: false };
  const token = readTokens(text)[0];
  if (!token) return { time: null, assumedAfternoon: false };
  const { minutes, assumed } = resolve(token);
  return { time: clock(minutes), assumedAfternoon: assumed };
}

export interface RangeReading {
  start: ClockTime | null;
  end: ClockTime | null;
  assumedAfternoon: boolean;
}

/** Reads "9:30 – 10:45 am". Several ranges in one cell give the first start and the last end. */
export function parseTimeRange(text: string): RangeReading {
  const tokens = readTokens(text);
  if (tokens.length === 0) return { start: null, end: null, assumedAfternoon: false };
  const last = tokens[tokens.length - 1]!;
  const first = tokens[0]!;
  if (tokens.length === 1) {
    const r = resolve(first);
    return { start: clock(r.minutes), end: null, assumedAfternoon: r.assumed };
  }
  const end = resolve(last);
  // "11:30 to 1:00 pm" starts in the morning; "1:30 to 3:00 pm" does not.
  if (!first.meridiem && last.meridiem) {
    const pm = minutesOf({ h: (first.h % 12) + 12, m: first.m });
    const am = minutesOf({ h: first.h % 12, m: first.m });
    const start = last.meridiem === 'p' && pm < end.minutes ? pm : am;
    return { start: clock(start), end: clock(end.minutes), assumedAfternoon: false };
  }
  return { ...pairTimes(resolve(first), end, last) };
}

function pairTimes(start: { minutes: number; assumed: boolean }, end: { minutes: number; assumed: boolean }, rawEnd: RawTime) {
  let finish = end.minutes;
  // "9:30 to 12:15" is fine; "11:00 to 7:30" with no meridiem means the evening.
  const lifted = !rawEnd.meridiem && finish < start.minutes && finish + 720 < 1440 && finish + 720 > start.minutes;
  if (lifted) finish += 720;
  return { start: clock(start.minutes), end: clock(finish), assumedAfternoon: start.assumed || end.assumed || lifted };
}

/** Reads separate start and end cells together, so one can settle the other. */
export function parseTimePair(startText: string, endText: string): RangeReading {
  const s = readTokens(startText)[0];
  const e = readTokens(endText)[0];
  if (s && e) return parseTimeRange(`${startText} - ${endText}`);
  const start = parseTime(startText);
  const end = parseTime(endText);
  return { start: start.time, end: end.time, assumedAfternoon: start.assumedAfternoon || end.assumedAfternoon };
}

/* ---------------------------------------------------------------- hours */

export interface HoursReading {
  hours: number | null;
  form: 'decimal' | 'clock' | 'minutes' | 'none';
}

/** Null for a run of digits too long to be a number of hours. */
const round4 = (n: number) => (n < 1e6 ? Math.round(n * 10_000) / 10_000 : null);

export function parseHours(input: string): HoursReading {
  const text = input.trim().toLowerCase().replace(/\u00a0/g, ' ');
  if (!text) return { hours: null, form: 'none' };
  let m = /^(-?\d*[.,]?\d+|\d+\.)\s*(?:h|hr|hrs|hour|hours)?\.?$/.exec(text);
  if (m) return { hours: round4(Number(m[1]!.replace(',', '.'))), form: 'decimal' };
  m = /^(\d{1,3}):([0-5]\d)(?::\d{2})?\s*(?:h|hrs?|hours?)?$/.exec(text);
  if (m) return { hours: round4(Number(m[1]) + Number(m[2]) / 60), form: 'clock' };
  m = /^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?)\.?$/.exec(text);
  if (m) return { hours: round4(Number(m[1]) / 60), form: 'minutes' };
  m = /^(\d+)\s*(?:h|hrs?|hours?)\.?,?\s*(?:and\s*)?(\d{1,2})\s*(?:m|mins?|minutes?)?\.?$/.exec(text);
  if (m) return { hours: round4(Number(m[1]) + Number(m[2]) / 60), form: 'minutes' };
  return { hours: null, form: 'none' };
}

export function parseAmount(input: string): number | null {
  const text = input.trim().replace(/[\s,]/g, '');
  const m = /^\(?-?(?:CA?D?)?\$?(\d+(?:\.\d{1,4})?)\)?$/i.exec(text);
  if (!m) return null;
  const value = Number(m[1]);
  return /^\(|-/.test(text) ? -value : value;
}

/** Lines that sum other lines rather than record work. */
export const TOTAL_ROW = /^(grand |sub-?|page )?totals?\b|^balance\b|^(brought|carried) forward\b|^hst\b|^amount due\b/i;
