import type { LogEntry } from '../../domain/types';
import { formatDate } from '../../deadlines/dates';
import type { Check, Flag } from '../context';
import { fold, isCorrespondence, similarity, timekeeperRole } from '../text';
import { h } from './missing';

const bare = (text: string) => fold(text).replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
const assists = (e: LogEntry) => ['clerk', 'student'].includes(timekeeperRole(e.current.timekeeper));

export const DUPLICATE_CHECKS: Check[] = [
  {
    id: 'duplicate',
    rules: ['docket-no-resubmission', 'docket-accuracy'],
    run: ({ entries }) => {
      const flags: Flag[] = [];
      const byDate = new Map<string, LogEntry[]>();
      for (const e of entries) {
        const text = bare(e.current.description);
        if (!text || !e.current.date) continue;
        const sameDay = byDate.get(e.current.date) ?? [];
        let best: { other: LogEntry; score: number } | null = null;
        for (const other of sameDay) {
          if (other.current.kind !== e.current.kind) continue;
          if (fold(other.current.timekeeper) !== fold(e.current.timekeeper)) continue;
          const score = bare(other.current.description) === text ? 1 : similarity(other.current.description, e.current.description);
          if (score >= 0.8 && (!best || score > best.score)) best = { other, score };
        }
        byDate.set(e.current.date, [...sameDay, e]);
        if (!best) continue;
        const { other, score } = best;
        const sameAmount = e.current.kind === 'service' ? other.current.hours === e.current.hours : other.current.amount === e.current.amount;
        const sameTimes = other.current.start === e.current.start && other.current.end === e.current.end;
        // Different times of day mean two sittings of the same work, which is ordinary.
        if (!sameTimes && other.current.start && e.current.start) continue;
        const identical = score === 1 && sameAmount;
        const plausibleRepeat = isCorrespondence(e.current.description) && !e.current.start;
        flags.push({
          entry: e,
          related: [other],
          level: 'concern',
          issue: identical ? 'Possible duplicate entry' : 'Very similar to another entry',
          why: identical
            ? `Entry ${other.position} has the same date, wording and ${e.current.kind === 'service' ? 'hours' : 'amount'}. Work should not be billed twice.`
            : `Entry ${other.position} on the same day is worded almost the same way.`,
          suggestion: identical
            ? { text: 'If it is a repeat, leave this one out of the reviewed log. If not, say what makes it different.', edit: { type: 'exclude' } }
            : { text: 'If they are separate work, make the difference clear.' },
          confidence: identical ? (plausibleRepeat ? 'low' : 'high') : plausibleRepeat ? 'low' : 'medium',
          because: plausibleRepeat
            ? 'Two similar letters or emails in one day are common.'
            : identical
              ? 'Everything recorded about the two entries matches.'
              : 'The wording overlaps, but the entries are not identical.',
        });
      }
      return flags;
    },
  },
  {
    id: 'billed-elsewhere',
    rules: ['docket-no-resubmission'],
    run: ({ entries, others }) => {
      const keyOf = (date: string | null, hours: number | null, text: string) => `${date}|${hours}|${text}`;
      const elsewhere = new Map(others.map((o) => [keyOf(o.date, o.hours, bare(o.description)), o] as const).reverse());
      return entries.flatMap((e): Flag[] => {
        const text = bare(e.current.description);
        if (!text || !e.current.date) return [];
        const match = elsewhere.get(keyOf(e.current.date, e.current.hours, text));
        return match
          ? [
              {
                entry: e,
                level: 'concern',
                issue: 'Also in another log for this case',
                why: `“${match.logName}” has an entry with the same date, wording and hours. Work that was already billed should not be billed again.`,
                suggestion: { text: 'If the other log was billed, leave this entry out.', edit: { type: 'exclude' } },
                confidence: 'medium',
                because: 'The entries match, but the other log may never have been submitted.',
              },
            ]
          : [];
      });
    },
  },
  {
    id: 'double-review',
    rules: ['docket-double-review'],
    run: ({ entries }) => {
      const byStaff = entries.filter((o) => assists(o) && /\b(review\w*|read|summari[sz]\w*|organi[sz]\w*|index\w*)\b/.test(fold(o.current.description)));
      if (!byStaff.length) return [];
      return entries.flatMap((e): Flag[] => {
        if (assists(e) || !/\b(review\w*|read|summari[sz]\w*)\b/.test(fold(e.current.description))) return [];
        const other = byStaff.find((o) => similarity(o.current.description, e.current.description) >= 0.5);
        return other
          ? [
              {
                entry: e,
                related: [other],
                level: 'concern',
                issue: 'Document also reviewed by staff',
                why: `Entry ${other.position} (${other.current.timekeeper}, ${formatDate(other.current.date, 'short')}, ${h(other.current.hours ?? 0)} hours) appears to cover the same documents. LAO’s tips say not to bill for reviewing what your clerk or staff has also billed for reviewing.`,
                suggestion: { text: 'Keep one, or say what your review added.' },
                confidence: 'medium',
                because: 'The descriptions are similar, but the documents may differ.',
              },
            ]
          : [];
      });
    },
  },
];
