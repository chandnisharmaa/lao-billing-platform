import type { LogEntry } from '../../domain/types';
import { caseTermination } from '../../cases/cases';
import { billingPeriods } from '../../deadlines/billing';
import { daysBetween, formatDate } from '../../deadlines/dates';
import type { Check, Flag } from '../context';
import { fold } from '../text';
import { countedHours } from './billing';
import { h, isService } from './missing';

const REMOVAL = /\bremov\w*\b[^.;]{0,40}\b(record|counsel|lawyer|solicitor)\b|\boff (the )?record\b/;

/** Entries grouped into one flag each, so a wrong certificate date does not produce fifty. */
function grouped(related: LogEntry[], flag: Omit<Flag, 'entry' | 'related'>): Flag[] {
  return related.length ? [{ ...flag, entry: null, related }] : [];
}

const which = (list: LogEntry[]) =>
  list.length === 1 ? `Entry ${list[0]!.position} is` : `${list.length} entries are`;

export const CERTIFICATE_CHECKS: Check[] = [
  {
    id: 'before-effective',
    rules: ['auth-effective-date'],
    run: ({ entries, caseRecord }) => {
      const effective = caseRecord?.effectiveDate;
      if (!effective) return [];
      const early = entries.filter((e) => e.current.date && e.current.date < effective);
      const far = early.some((e) => daysBetween(e.current.date!, effective) > 30);
      return grouped(early, {
        level: 'concern',
        issue: 'Work before the certificate’s effective date',
        why: `${which(early)} dated before ${formatDate(effective)}. Payment covers services on or after the effective date unless LAO backdates it.${far ? ' Some of this work is more than 30 days earlier, which LAO’s payment messages single out.' : ''}`,
        suggestion: { text: 'Ask LAO about backdating before you bill this work, or leave it out.' },
        confidence: far ? 'high' : 'medium',
        because: 'It relies on the effective date you recorded for this case.',
      });
    },
  },
  {
    id: 'after-cancellation',
    rules: ['auth-cancelled'],
    run: ({ entries, caseRecord }) => {
      const cancelled = caseRecord?.cancellationDate;
      if (!cancelled) return [];
      const late = entries.filter((e) => e.current.date && e.current.date >= cancelled && !REMOVAL.test(fold(e.current.description)));
      return grouped(late, {
        level: 'concern',
        issue: 'Work after the certificate was cancelled',
        why: `${which(late)} dated on or after ${formatDate(cancelled)}. LAO does not pay for work after cancellation, other than getting off the record or work the notice allows.`,
        suggestion: { text: 'Check the cancellation notice. If the certificate was reinstated, update the case.' },
        confidence: 'high',
        because: 'It relies on the cancellation date you recorded for this case.',
      });
    },
  },
  {
    id: 'after-termination',
    rules: ['auth-terminated'],
    run: ({ entries, caseRecord }) => {
      const end = caseRecord && caseTermination(caseRecord);
      if (!end) return [];
      const late = entries.filter((e) => e.current.date && e.current.date >= end);
      return grouped(late, {
        level: 'concern',
        issue: 'Work after the certificate ended',
        why: `${which(late)} dated on or after ${formatDate(end)}, ${caseRecord!.extendedTerminationDate ? 'the extended termination date' : 'three years from issue'}. LAO reduces accounts for services after termination.`,
        suggestion: { text: 'If LAO extended the certificate, record the new date on the case. If not, ask about reinstatement before billing.' },
        confidence: 'high',
        because: 'It relies on the certificate dates you recorded for this case.',
      });
    },
  },
  {
    id: 'past-deadline',
    rules: ['deadline-billing', 'deadline-late-account'],
    run: ({ entries, caseRecord, today, book }) => {
      if (!caseRecord?.issueDate) return [];
      const termination = caseTermination(caseRecord);
      return billingPeriods(caseRecord.issueDate, termination, book.number('deadline-billing', 'monthsAfterAnniversary', 6))
        .filter((p) => p.deadline < today)
        .flatMap((p) => {
          const late = entries.filter((e) => e.current.date && e.current.date >= p.from && e.current.date < p.anniversary);
          return grouped(late, {
            part: `year-${p.number}`,
            level: 'concern',
            issue: `Billing deadline passed on ${formatDate(p.deadline)}`,
            why: `${which(late)} from the certificate year ending ${formatDate(p.anniversary)}. Work from that year had to be billed by ${formatDate(p.deadline)}. Late accounts are not eligible for payment unless LAO approves an extension.`,
            suggestion: { text: 'If this work was already billed, leave it out. If not, send a written extension request with the account and explain the delay.' },
            confidence: 'medium',
            because: 'It is calculated from the issue date you recorded. The log doesn’t show whether this work was billed on time.',
          });
        });
    },
  },
  {
    id: 'over-hours',
    rules: ['auth-exceeds-hours', 'auth-obtain-first', 'tariff-clerk-third'],
    run: ({ entries, caseRecord, book }) => {
      const authorized = caseRecord?.authorizedHours;
      if (authorized === null || authorized === undefined) return [];
      const divisor = book.number('tariff-clerk-third', 'divisor', 3);
      const total = entries.filter(isService).reduce((n, e) => n + countedHours(e, divisor), 0);
      const used = caseRecord!.hoursUsed ?? 0;
      const alone = total > authorized + 0.001;
      if (!alone && used + total <= authorized + 0.001) return [];
      return [
        {
          entry: null,
          level: 'concern',
          issue: 'More hours than the certificate authorizes',
          why: alone
            ? `This log comes to ${h(total)} counted hours and the case has ${h(authorized)} authorized. Without a discretion request, LAO settles at the authorized maximum.`
            : `This log adds ${h(total)} counted hours to the ${h(used)} already used, against ${h(authorized)} authorized.`,
          suggestion: { text: 'Get every available authorization before billing, or prepare a request for additional hours.' },
          confidence: alone ? 'high' : 'low',
          because: alone ? 'It compares this log with the hours you recorded for the case.' : 'If “hours used” already includes this log, this flag doesn’t apply.',
        },
      ];
    },
  },
];
