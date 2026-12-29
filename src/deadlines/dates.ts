import type { ISODate } from '../domain/types';

/** Calendar arithmetic on plain dates. No time zones are involved at any point. */

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseISO(date: ISODate): { y: number; m: number; d: number } | null {
  const match = PATTERN.exec(date);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return isRealDate(y, m, d) ? { y, m, d } : null;
}

export function isRealDate(y: number, m: number, d: number): boolean {
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m) && y >= 1900 && y <= 2200;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function toISO(y: number, m: number, d: number): ISODate {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function toUTC(date: ISODate): number {
  const p = parseISO(date);
  if (!p) throw new Error(`Not a calendar date: ${date}`);
  return Date.UTC(p.y, p.m - 1, p.d);
}

export function addDays(date: ISODate, days: number): ISODate {
  const t = new Date(toUTC(date) + days * 86_400_000);
  return toISO(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/**
 * Adds calendar months. When the target month is shorter, the last day of that month is
 * used (August 31 plus six months is February 28 or 29).
 */
export function addMonths(date: ISODate, months: number): ISODate {
  const p = parseISO(date);
  if (!p) throw new Error(`Not a calendar date: ${date}`);
  const index = p.y * 12 + (p.m - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return toISO(y, m, Math.min(p.d, daysInMonth(y, m)));
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
}

/** Today in the lawyer's own time zone. */
export function today(now: Date = new Date()): ISODate {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatDate(date: ISODate | null, style: 'long' | 'short' = 'long'): string {
  if (!date) return '';
  const p = parseISO(date);
  if (!p) return date;
  const month = MONTHS[p.m - 1]!;
  return style === 'long' ? `${month} ${p.d}, ${p.y}` : `${month.slice(0, 3)} ${p.d}, ${p.y}`;
}

export function formatDateTime(iso: string): string {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return iso;
  const h = t.getHours();
  const time = `${h % 12 || 12}:${String(t.getMinutes()).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`;
  return `${formatDate(today(t), 'short')}, ${time}`;
}

export function describeDistance(days: number): string {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return '1 day overdue';
  return days > 0 ? `In ${days} days` : `${-days} days overdue`;
}
