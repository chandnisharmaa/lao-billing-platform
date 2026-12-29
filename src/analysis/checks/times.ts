import { toMinutes } from '../../documents/values';
import type { LogEntry } from '../../domain/types';
import { daysBetween, formatDate } from '../../deadlines/dates';
import { blank } from '../blanks';
import type { Check, Flag } from '../context';
import { fold, isCourtAttendance, isTrialAttendance, mentionsCourt } from '../text';
import { h, isService, spanOf, tenth } from './missing';

/** LAO's own sample docket records 20 minutes as 0.4, so a difference of up to a tenth is normal. */
const TOLERANCE = 0.1001;

function byDay(entries: LogEntry[]): Map<string, LogEntry[]> {
  const groups = new Map<string, LogEntry[]>();
  for (const e of entries) {
    if (!e.current.date || !isService(e)) continue;
    const key = `${e.current.date}|${fold(e.current.timekeeper)}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return groups;
}

export const TIME_CHECKS: Check[] = [
  {
    id: 'times-reversed',
    rules: ['docket-accuracy'],
    run: ({ entries }) =>
      entries
        .filter((e) => e.current.start && e.current.end && toMinutes(e.current.end) <= toMinutes(e.current.start))
        .map((e) => ({
          entry: e,
          level: 'concern',
          issue: 'End time is not after start time',
          why: 'The end time is the same as, or earlier than, the start time. One of them is probably wrong, or a.m. and p.m. are swapped.',
          suggestion: { text: 'Correct the times from your own records.' },
          confidence: 'high',
          because: 'This compares the two recorded times.',
        })),
  },
  {
    id: 'time-mismatch',
    rules: ['docket-accuracy'],
    run: ({ entries }) =>
      entries.flatMap((e): Flag[] => {
        const span = spanOf(e);
        const { hours } = e.current;
        if (!isService(e) || span === null || hours === null || hours - span <= TOLERANCE) return [];
        return [
          {
            entry: e,
            level: 'concern',
            issue: 'Hours are more than the times show',
            why: `The start and end times come to ${h(span)} hours, but ${h(hours)} hours are recorded.`,
            suggestion: { text: `Use ${tenth(span)} hours if the times are right. If the hours are right, correct the times.`, edit: { type: 'set', field: 'hours', value: tenth(span) } },
            confidence: 'high',
            because: 'This is arithmetic on the recorded times.',
          },
        ];
      }),
  },
  {
    id: 'time-under',
    rules: ['docket-discount'],
    run: ({ entries }) =>
      entries.flatMap((e): Flag[] => {
        const span = spanOf(e);
        const { hours } = e.current;
        if (!isService(e) || span === null || hours === null || hours <= 0 || span - hours <= TOLERANCE) return [];
        if (/\b(lunch|recess|break|discount|reduced|no charge|less)\b/.test(fold(e.current.description))) return [];
        return [
          {
            entry: e,
            level: 'suggestion',
            issue: 'Hours are less than the times show',
            why: `The start and end times come to ${h(span)} hours, but ${h(hours)} hours are recorded. A reader can’t tell whether that is a break, a discount or an error.`,
            suggestion: {
              text: `Say why, or correct the entry.`,
              edit: { type: 'append', text: `; ${blank('why billed time is less than the times shown, for example a break or a discount')}` },
            },
            confidence: 'high',
            because: 'This is arithmetic on the recorded times.',
          },
        ];
      }),
  },
  {
    id: 'overlap',
    rules: ['docket-accuracy'],
    run: ({ entries }) =>
      [...byDay(entries).values()].flatMap((day) => {
        const timed = day.filter((e) => spanOf(e) !== null).sort((a, b) => a.current.start!.localeCompare(b.current.start!));
        const flags: Flag[] = [];
        let latest = timed[0];
        for (const e of timed.slice(1)) {
          const shared = toMinutes(latest!.current.end!) - toMinutes(e.current.start!);
          if (shared > 1) {
            const named = Boolean(e.current.timekeeper);
            flags.push({
              entry: e,
              related: [latest!],
              level: 'concern',
              issue: 'Overlaps another entry',
              why: `This entry starts before entry ${latest!.position} ends, so ${Math.min(shared, Math.round(spanOf(e)! * 60))} minutes on ${formatDate(e.current.date)} are recorded twice${named ? ` for ${e.current.timekeeper}` : ''}.`,
              suggestion: { text: 'Correct the times, or separate the two tasks.' },
              confidence: named ? 'high' : 'medium',
              because: named ? 'Both entries name the same person and their times cross.' : 'The times cross, but the log does not say whether one person did both.',
            });
          }
          if (e.current.end! > latest!.current.end!) latest = e;
        }
        return flags;
      }),
  },
  {
    id: 'daily-limit',
    rules: ['tariff-daily-limit'],
    run: ({ entries, book }) => {
      const max = book.number('tariff-daily-limit', 'maxHours', 10);
      const weight = book.number('tariff-daily-limit', 'trialWeight', 0.5);
      return [...byDay(entries).values()].flatMap((day): Flag[] => {
        const trial = day.filter((e) => isTrialAttendance(e.current.description));
        const sum = (list: LogEntry[]) => list.reduce((n, e) => n + (e.current.hours ?? 0), 0);
        const counted = sum(day) - sum(trial) * (1 - weight);
        if (counted <= max + 0.001) return [];
        const who = day[0]!.current.timekeeper;
        const courtUnclear = day.some((e) => mentionsCourt(e.current.description));
        const certain = Boolean(who) && !courtUnclear;
        return [
          {
            entry: day[day.length - 1]!,
            related: day.slice(0, -1),
            level: certain ? 'conflict' : 'concern',
            issue: `More than ${h(max)} hours in one day`,
            why:
              `${h(sum(day))} hours are recorded${who ? ` for ${who}` : ''} on ${formatDate(day[0]!.current.date)}` +
              (trial.length ? `, or ${h(counted)} when each trial hour is counted as ${h(weight)}` : '') +
              `. LAO pays for no more than ${h(max)} hours a day for each person, across all certificates.`,
            suggestion: { text: 'Check the dates and hours. If they are right, the time over the limit will not be paid.' },
            confidence: certain ? 'high' : 'medium',
            because: certain
              ? 'The hours are added up from entries that name one person, with no court time that might count as half.'
              : who
                ? 'Some entries mention court. Time at trial counts as half, and the log may not make that clear.'
                : 'The log does not say whether one person did all of this work.',
          },
        ];
      });
    },
  },
  {
    id: 'lunch',
    rules: ['docket-lunch'],
    run: ({ entries }) =>
      entries.flatMap((e): Flag[] => {
        const span = spanOf(e);
        const { start, end, hours, description } = e.current;
        if (span === null || hours === null || !isCourtAttendance(description)) return [];
        if (start! > '12:00' || end! < '14:00' || span - hours >= 0.45 || /\b(lunch|recess|break)\b/.test(fold(description))) return [];
        return [
          {
            entry: e,
            level: 'concern',
            issue: 'No lunch recess shown',
            why: 'This court attendance runs through midday without mentioning lunch. LAO says it will deduct at least half an hour when a docket does not account for it.',
            suggestion: {
              text: 'Take the recess out of the hours, or say what you did during it.',
              edit: { type: 'append', text: `; lunch recess ${blank('times of the recess, or the work done during it')}` },
            },
            confidence: 'medium',
            because: 'Courts usually recess for lunch, but the log can’t show whether this one did.',
          },
        ];
      }),
  },
  {
    id: 'unusual-duration',
    rules: ['docket-accuracy', 'docket-description'],
    run: ({ entries }) =>
      entries.flatMap((e): Flag[] => {
        const { hours } = e.current;
        if (!isService(e) || hours === null) return [];
        if (hours <= 0 || hours > 24)
          return [
            {
              entry: e,
              level: 'concern',
              issue: 'Hours can’t be right',
              why: `${h(hours)} hours is not a possible length for one day’s service.`,
              suggestion: { text: 'Correct the hours from your own records.' },
              confidence: 'high',
              because: 'The number is outside what a day allows.',
            },
          ];
        if (hours >= 6 && !isCourtAttendance(e.current.description))
          return [
            {
              entry: e,
              level: 'suggestion',
              issue: 'Unusually long single entry',
              why: `${h(hours)} hours is recorded as one task. A long block with no breakdown is hard to assess.`,
              suggestion: { text: 'Split it into the tasks that made it up, each with its own time.' },
              confidence: 'medium',
              because: 'Long entries can be accurate. This is about how it reads.',
            },
          ];
        return [];
      }),
  },
  {
    id: 'odd-hours',
    rules: ['docket-accuracy'],
    run: ({ entries }) =>
      entries
        .filter((e) => e.current.start && e.current.end && e.current.end > e.current.start && (e.current.start < '06:00' || e.current.end > '23:00'))
        .map((e) => ({
          entry: e,
          level: 'suggestion',
          issue: 'Unusual time of day',
          why: 'This work is recorded very early or very late. That can be right, but it is also what a mix-up of a.m. and p.m. looks like.',
          suggestion: { text: 'Check the times. If they are right, override this flag.' },
          confidence: 'low',
          because: 'Nothing else in the entry suggests an error.',
        })),
  },
  {
    id: 'date-check',
    rules: ['docket-accuracy'],
    run: ({ entries, today }) =>
      entries.flatMap((e, i): Flag[] => {
        const { date } = e.current;
        if (!date) return [];
        if (date > today)
          return [
            {
              entry: e,
              level: 'concern',
              issue: 'Date is in the future',
              why: `${formatDate(date)} has not happened yet.`,
              suggestion: { text: 'Correct the date from your own records.' },
              confidence: 'high',
              because: 'The date is later than today’s date on this computer.',
            },
          ];
        const near = (from: number, step: number) => {
          for (let n = from + step; n >= 0 && n < entries.length; n += step) if (entries[n]!.current.date) return entries[n]!.current.date!;
          return null;
        };
        const [before, after] = [near(i, -1), near(i, 1)];
        if (before && after && Math.abs(daysBetween(before, after)) < 120 && Math.abs(daysBetween(before, date)) > 270 && Math.abs(daysBetween(after, date)) > 270)
          return [
            {
              entry: e,
              level: 'concern',
              issue: 'Date is far from the entries around it',
              why: `This entry is dated ${formatDate(date)}, between entries from ${formatDate(before)} and ${formatDate(after)}. The year may be wrong.`,
              suggestion: { text: 'Check the year.' },
              confidence: 'medium',
              because: 'Its neighbours agree with each other and not with this date.',
            },
          ];
        return [];
      }),
  },
  {
    id: 'order',
    rules: ['docket-order'],
    run: ({ entries, sortByDate }) => {
      if (sortByDate) return [];
      let latest = '';
      const late = entries.filter((e) => {
        if (!e.current.date) return false;
        if (e.current.date < latest) return true;
        latest = e.current.date;
        return false;
      });
      if (!late.length) return [];
      return [
        {
          entry: null,
          related: late,
          level: 'conflict',
          issue: 'Entries are out of date order',
          why: `The detailed account must be in chronological order. ${late.length === 1 ? `Entry ${late[0]!.position} comes` : `${late.length} entries come`} after a later date.`,
          suggestion: { text: 'Put the reviewed log in date order when it is exported. Your original is not changed.', edit: { type: 'sort' } },
          confidence: 'high',
          because: 'This compares the recorded dates.',
        },
      ];
    },
  },
  {
    id: 'rounded-pattern',
    rules: ['docket-date-duration'],
    run: ({ entries }) => {
      const long = entries.filter((e) => isService(e) && (e.current.hours ?? 0) >= 0.5);
      const round = long.filter((e) => Number.isInteger(Math.round(e.current.hours! * 100) / 50));
      if (long.length < 8 || round.length / long.length < 0.85) return [];
      return [
        {
          entry: null,
          related: round,
          level: 'suggestion',
          issue: 'Most times are whole or half hours',
          why: `${round.length} of ${long.length} longer entries are whole or half hours. LAO asks for the actual time spent, and a pattern like this can look estimated.`,
          suggestion: { text: 'Compare these entries with your calendar or time records and enter the actual tenths.' },
          confidence: 'medium',
          because: 'The pattern is clear, but it does not show that any one entry is wrong.',
        },
      ];
    },
  },
];
