import { parseHours, toMinutes } from '../../documents/values';
import type { LogEntry } from '../../domain/types';
import type { Check } from '../context';
import { hasBlanks } from '../blanks';
import { isCourtAttendance } from '../text';

export const isService = (e: LogEntry) => e.current.kind === 'service';
export const tenth = (n: number) => Math.round(n * 10) / 10;

/** Length of the recorded start and end, in hours. Null when either is missing or they run backwards. */
export function spanOf(e: LogEntry): number | null {
  const { start, end } = e.current;
  if (!start || !end) return null;
  const minutes = toMinutes(end) - toMinutes(start);
  return minutes > 0 ? minutes / 60 : null;
}

export const h = (n: number) => String(Math.round(n * 100) / 100);

export const MISSING_CHECKS: Check[] = [
  {
    id: 'blanks',
    rules: ['docket-description'],
    run: ({ entries }) =>
      entries
        .filter((e) => hasBlanks(e.current.description))
        .map((e) => ({
          entry: e,
          level: 'conflict',
          issue: 'Blanks left to fill in',
          why: 'You accepted suggested wording, and it still has blanks. The entry is not a full description until they are completed.',
          suggestion: { text: 'Edit the entry and replace each marked blank with what happened. Delete any that don’t apply.' },
          confidence: 'high',
          because: 'The blanks are in the entry.',
        })),
  },
  {
    id: 'missing-date',
    rules: ['docket-date-duration'],
    run: ({ entries }) =>
      entries
        .filter((e) => !e.current.date)
        .map((e) => ({
          entry: e,
          level: 'conflict',
          issue: e.current.dateText ? 'Date can’t be read' : 'Date missing',
          why: e.current.dateText
            ? `“${e.current.dateText}” is not a complete calendar date. Every service needs the date it was provided.`
            : 'Every service needs the date it was provided. This entry has none.',
          suggestion: { text: 'Enter the date from your own records.' },
          confidence: 'high',
          because: 'The date is absent or incomplete in the log.',
        })),
  },
  {
    id: 'missing-hours',
    rules: ['docket-date-duration'],
    run: ({ entries }) =>
      entries
        .filter((e) => isService(e) && e.current.hours === null)
        .map((e) => {
          const span = spanOf(e);
          return {
            entry: e,
            level: 'conflict' as const,
            issue: 'Time spent missing',
            why: e.current.hoursText
              ? `“${e.current.hoursText}” could not be read as a duration. Every service needs the time it took.`
              : 'Every service needs the time it took. This entry has none.',
            suggestion:
              span !== null
                ? { text: `Your start and end times come to ${tenth(span)} hours. Use that if all of it was billable.`, edit: { type: 'set' as const, field: 'hours' as const, value: tenth(span) } }
                : { text: 'Enter the time from your own records.' },
            confidence: 'high' as const,
            because: 'No duration was found in the log.',
          };
        }),
  },
  {
    id: 'missing-description',
    rules: ['docket-description'],
    run: ({ entries }) =>
      entries
        .filter((e) => !e.current.description.trim())
        .map((e) => ({
          entry: e,
          level: 'conflict',
          issue: 'Description missing',
          why: 'The detailed account must describe each service. This entry has no description.',
          suggestion: { text: 'Describe what was done, for whom and why, from your own records.' },
          confidence: 'high',
          because: 'The description is empty.',
        })),
  },
  {
    id: 'missing-times',
    rules: ['docket-times'],
    run: ({ entries, book }) => {
      const threshold = book.number('docket-times', 'thresholdHours', 0.5);
      return entries
        .filter((e) => isService(e) && e.current.hours !== null && e.current.hours >= threshold && (!e.current.start || !e.current.end))
        .map((e) => {
          const missing = !e.current.start && !e.current.end ? 'a start or end time' : e.current.start ? 'an end time' : 'a start time';
          return {
            entry: e,
            level: 'conflict' as const,
            issue: 'Start or end time missing',
            why: `This entry is ${h(e.current.hours!)} hours and has no ${missing.replace(/^an? /, '')}. Services of ${h(threshold)} hours or more need both.`,
            suggestion: { text: 'Add the times from your own records. They are never estimated for you.' },
            confidence: 'high' as const,
            because: 'The time is absent from the log.',
          };
        });
    },
  },
  {
    id: 'court-times',
    rules: ['docket-court-times'],
    run: ({ entries, book }) => {
      const threshold = book.number('docket-times', 'thresholdHours', 0.5);
      return entries
        .filter((e) => isService(e) && isCourtAttendance(e.current.description) && (e.current.hours ?? 0) < threshold && (!e.current.start || !e.current.end))
        .map((e) => ({
          entry: e,
          level: 'concern',
          issue: 'Court times missing',
          why: 'Every court attendance needs a start and end time, even a short one.',
          suggestion: { text: 'Add the times from your own records or the court’s.' },
          confidence: 'medium',
          because: 'The wording reads like a court attendance, but that is an inference from a few words.',
        }));
    },
  },
  {
    id: 'tenths',
    rules: ['docket-tenths'],
    run: ({ entries }) =>
      entries
        .filter((e) => isService(e) && e.current.hours !== null && e.current.hours > 0 && Math.abs(e.current.hours * 10 - Math.round(e.current.hours * 10)) > 0.001)
        .map((e) => {
          const hours = e.current.hours!;
          const span = spanOf(e);
          const [low, high] = [Math.floor(hours * 10) / 10, Math.ceil(hours * 10) / 10];
          const halfway = Math.abs(hours * 100 - Math.round(hours * 100)) < 0.001 && Math.round(hours * 100) % 10 === 5;
          const shown = parseHours(e.current.hoursText).form === 'minutes' || parseHours(e.current.hoursText).form === 'clock' ? `“${e.current.hoursText}”` : h(hours);
          const value = span !== null ? tenth(span) : tenth(hours);
          const usable = value > 0 && (span !== null || !halfway);
          return {
            entry: e,
            level: 'conflict' as const,
            issue: 'Not in tenths of an hour',
            why: `${shown} is not a whole number of tenths. LAO asks for time in tenths of an hour, where 0.1 is six minutes.`,
            suggestion: usable
              ? {
                  text: span !== null ? `Your start and end times come to ${value} hours.` : `The nearest tenth is ${value} hours.`,
                  edit: { type: 'set' as const, field: 'hours' as const, value },
                }
              : { text: `Enter the actual time: ${low} hours is ${Math.round(low * 60)} minutes and ${high} hours is ${Math.round(high * 60)} minutes.` },
            confidence: 'high' as const,
            because: 'This is arithmetic on the recorded time.',
          };
        }),
  },
  {
    id: 'no-timekeeper',
    rules: ['docket-description'],
    run: ({ entries }) => {
      const services = entries.filter(isService);
      const unnamed = services.filter((e) => !e.current.timekeeper.trim());
      if (!unnamed.length) return [];
      const why = 'LAO asks dockets to show who provided each service. Payment messages 105 and 106 are sent when an account does not identify the lawyer.';
      if (unnamed.length === services.length)
        return [
          {
            entry: null,
            level: 'concern',
            issue: 'Log does not say who did the work',
            why,
            suggestion: { text: 'If the log covers more than one person, name the person on each entry. If it is all one lawyer’s work, the account itself may already show that.' },
            confidence: 'medium',
            because: 'No entry names anyone, but the name may appear elsewhere in your account.',
          },
        ];
      return unnamed.map((e) => ({
        entry: e,
        level: 'concern',
        issue: 'Person not named',
        why,
        suggestion: { text: 'Enter who did this work, as the other entries do.' },
        confidence: 'high',
        because: 'Other entries in this log name someone and this one does not.',
      }));
    },
  },
];
