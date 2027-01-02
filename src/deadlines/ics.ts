import type { Deadline } from '../domain/types';
import { addDays } from './dates';

const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Lines may hold at most 75 bytes, so longer ones continue on the next line after a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  for (const ch of line) {
    if (encoder.encode(current + ch).length > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = '';
    }
    current += ch;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compact = (date: string) => date.replace(/-/g, '');

export function toCalendar(deadlines: Deadline[], referenceOf: (caseId: string | null) => string | null, now = new Date()): string {
  const stamp = `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tenths//Billing deadlines//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const d of deadlines) {
    const reference = referenceOf(d.caseId);
    const summary = `${reference ? `${reference}: ` : ''}${d.title}${d.origin === 'official' && !d.confirmed ? ' (check against certificate)' : ''}`;
    lines.push(
      'BEGIN:VEVENT',
      // Not the product's name on purpose: calendars would add every deadline again under a new one.
      `UID:${d.id}@owed.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(d.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(d.date, 1))}`,
      `SUMMARY:${escape(summary)}`,
      ...(d.basis ? [`DESCRIPTION:${escape(d.basis)}`] : []),
      'TRANSP:TRANSPARENT',
    );
    for (const days of [...new Set(d.reminderDays)].sort((a, b) => b - a))
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(summary)}`, days > 0 ? `TRIGGER:-P${days}D` : 'TRIGGER:PT0S', 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
