import type { CaseRecord, Deadline, ISODate } from '../domain/types';
import { caseTermination } from '../cases/cases';
import type { RuleBook } from '../rules/rulebook';
import { billingPeriods } from './billing';
import { addDays, formatDate } from './dates';

/**
 * Deadlines worked out from LAO rules that were verified in the rules database. Each comes from
 * the dates of one certificate; nothing is assumed to be shared between certificates. Every
 * result starts unconfirmed, because LAO prints the deadlines on the certificate's cover page
 * and may have varied them. A rule that is turned off produces no deadline.
 */
export interface OfficialDeadline {
  kind: string;
  title: string;
  date: ISODate;
  basis: string;
  ruleId: string;
}

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];

export function certificateDeadlines(record: CaseRecord, book: RuleBook): OfficialDeadline[] {
  const out: OfficialDeadline[] = [];
  const issue = record.issueDate;
  if (!issue) return out;
  const termination = caseTermination(record)!;

  if (book.isActive('deadline-billing')) {
    const months = book.number('deadline-billing', 'monthsAfterAnniversary', 6);
    for (const { number, from, anniversary, deadline } of billingPeriods(issue, termination, months)) {
      // A certificate cancelled before this year began has no work in it to bill.
      if (record.cancellationDate && from >= record.cancellationDate) break;
      out.push({
        kind: `billing-${number}`,
        title: `${ORDINALS[number - 1] ?? `${number}th`} billing deadline`,
        date: deadline,
        basis: `Bill all work from ${formatDate(from)} up to the ${formatDate(anniversary)} anniversary. Due ${months} months after it.`,
        ruleId: 'deadline-billing',
      });
    }
  }
  if (!record.cancellationDate) {
    if (book.isActive('deadline-extension-request')) {
      const days = book.number('deadline-extension-request', 'daysBefore', 60);
      out.push({
        kind: 'extension-request',
        title: 'Report to LAO and request an extension',
        date: addDays(termination, -days),
        basis: `${days} days before the certificate ends on ${formatDate(termination)}. Needed only if the work won’t be finished by then.`,
        ruleId: 'deadline-extension-request',
      });
    }
    if (book.isActive('deadline-termination'))
      out.push({
        kind: 'termination',
        title: 'Certificate ends',
        date: termination,
        basis: record.extendedTerminationDate ? 'The extended date you recorded.' : `Three years after issue on ${formatDate(issue)}, unless LAO extends it.`,
        ruleId: 'deadline-termination',
      });
  }
  if (!record.acknowledgedDate && book.isActive('deadline-acknowledge')) {
    const days = book.number('deadline-acknowledge', 'expiryDays', 90);
    out.push({
      kind: 'acknowledge',
      title: 'Certificate expires if not acknowledged',
      date: addDays(issue, days),
      basis: `${days} days after issue, unless LAO extended it. No acknowledgement date is recorded for this case.`,
      ruleId: 'deadline-acknowledge',
    });
  }
  if (record.acknowledgedDate && record.travel !== 'authorized' && !record.cancellationDate && book.isActive('deadline-travel-request')) {
    const days = book.number('deadline-travel-request', 'days', 30);
    out.push({
      kind: 'travel-request',
      title: 'Apply for travel, if needed',
      date: addDays(record.acknowledgedDate, days),
      basis: `${days} days after you acknowledged the certificate. Needed only if the case will involve travel.`,
      ruleId: 'deadline-travel-request',
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Deadlines that start from something that happens during the case. */
export interface EventType {
  id: string;
  label: string;
  title: string;
  ruleId: string;
  fallbackDays: number;
  param: string;
  basis: string;
  /** The period runs from delivery of a notice, which section 122 of the Rules defines. */
  fromDelivery?: boolean;
}

export const EVENT_TYPES: EventType[] = [
  { id: 'certificate-received', label: 'I received a certificate', title: 'Accept or decline the certificate', ruleId: 'deadline-acknowledge', fallbackDays: 30, param: 'days', basis: 'after you received the certificate' },
  { id: 'account-submitted', label: 'I submitted an account', title: 'Give the client a copy of the account', ruleId: 'deadline-client-copy', fallbackDays: 14, param: 'days', basis: 'after you submitted the account' },
  { id: 'account-settled', label: 'LAO settled an account', title: 'Request retroactive discretion', ruleId: 'deadline-retroactive-discretion', fallbackDays: 60, param: 'days', basis: 'after the account was settled. Applies only if you did not ask for discretion with the account' },
  { id: 'discretion-decision', label: 'I received a discretion decision', title: 'Request a review of the discretion decision', ruleId: 'deadline-discretion-review', fallbackDays: 60, param: 'days', basis: 'after notice of the decision was delivered', fromDelivery: true },
  { id: 'account-decision', label: 'I received a decision disallowing fees or setting a budget', title: 'Request a review of the decision', ruleId: 'deadline-account-review', fallbackDays: 30, param: 'days', basis: 'after notice of the decision was delivered', fromDelivery: true },
];

export function eventDeadline(type: EventType, eventDate: ISODate, book: RuleBook): OfficialDeadline | null {
  if (!book.isActive(type.ruleId)) return null;
  const days = book.number(type.ruleId, type.param, type.fallbackDays);
  return { kind: `${type.id}-${eventDate}`, title: type.title, date: addDays(eventDate, days), basis: `${days} days ${type.basis} (${formatDate(eventDate)}).`, ruleId: type.ruleId };
}

export function toDeadline(o: OfficialDeadline, id: string, caseRecord: CaseRecord | null, reminderDays: number[]): Deadline {
  return {
    id,
    caseId: caseRecord?.id ?? null,
    title: o.title,
    date: o.date,
    origin: 'official',
    officialKind: o.kind,
    ruleId: o.ruleId,
    basis: o.basis,
    confirmed: false,
    completedAt: null,
    reminderDays,
    notes: '',
    isDemo: caseRecord?.isDemo ?? false,
    createdAt: new Date().toISOString(),
  };
}

export interface OfficialComparison {
  official: OfficialDeadline;
  saved: Deadline | null;
  /** Saved earlier from a certificate date or rule that has since changed. */
  moved: boolean;
}

/** Sets what the certificate gives today beside what is already being tracked. */
export function compareOfficial(record: CaseRecord, deadlines: Deadline[], book: RuleBook): OfficialComparison[] {
  return certificateDeadlines(record, book).map((official) => {
    const saved = deadlines.find((d) => d.caseId === record.id && d.origin === 'official' && d.officialKind === official.kind) ?? null;
    // Once confirmed against the certificate, the lawyer's date stands even if it differs.
    return { official, saved, moved: Boolean(saved && !saved.confirmed && !saved.completedAt && saved.date !== official.date) };
  });
}
