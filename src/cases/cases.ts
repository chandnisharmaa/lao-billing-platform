import type { CaseRecord, Deadline, HoursRequest, ISODate, PracticeArea, WorkLog } from '../domain/types';
import { terminationDate } from '../deadlines/billing';
import { daysBetween, parseISO } from '../deadlines/dates';

export const MATTER_TYPES: Record<PracticeArea, string[]> = {
  family: [
    'Decision-making responsibility and parenting time',
    'Parenting time only',
    'Child support',
    'Spousal support',
    'Child and spousal support',
    'Property and equalization',
    'Restraining order',
    'Motion to change',
    'Divorce with corollary issues',
    'Domestic contract',
    'Other family matter',
  ],
  'child-protection': [
    'Supervision order',
    'Interim society care',
    'Extended society care',
    'Temporary care and custody',
    'Status review',
    'Openness application',
    'Customary care or ADR',
    'Other child protection matter',
  ],
};

export function blankCase(id: string): CaseRecord {
  const now = new Date().toISOString();
  return {
    id,
    reference: '',
    area: 'family',
    matterType: '',
    certificateNumber: '',
    issueDate: null,
    effectiveDate: null,
    acknowledgedDate: null,
    extendedTerminationDate: null,
    cancellationDate: null,
    authorizedHours: null,
    hoursUsed: null,
    travel: 'unknown',
    status: 'active',
    notes: '',
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };
}

export type CaseErrors = Partial<Record<keyof CaseRecord, string>>;

export function validateCase(record: CaseRecord, others: CaseRecord[]): CaseErrors {
  const errors: CaseErrors = {};
  const reference = record.reference.trim();
  if (!reference) errors.reference = 'Enter a file reference.';
  else if (others.some((o) => o.id !== record.id && o.reference.trim().toLowerCase() === reference.toLowerCase()))
    errors.reference = 'Another case already uses this reference.';
  if (!record.matterType) errors.matterType = 'Choose a matter type.';
  for (const field of ['authorizedHours', 'hoursUsed'] as const) {
    const value = record[field];
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 9999))
      errors[field] = 'Enter hours as a number between 0 and 9,999.';
  }
  for (const field of ['issueDate', 'effectiveDate', 'acknowledgedDate', 'extendedTerminationDate', 'cancellationDate'] as const) {
    if (record[field] && !parseISO(record[field])) errors[field] = 'Enter a real calendar date.';
  }
  if (record.issueDate && record.extendedTerminationDate && !errors.extendedTerminationDate) {
    if (record.extendedTerminationDate <= terminationDate(record.issueDate))
      errors.extendedTerminationDate = 'An extended date falls after the standard three-year termination date.';
  }
  if (record.issueDate && record.acknowledgedDate && record.acknowledgedDate < record.issueDate)
    errors.acknowledgedDate = 'The acknowledgement cannot be before the issue date.';
  if (record.issueDate && record.cancellationDate && record.cancellationDate < record.issueDate)
    errors.cancellationDate = 'A cancellation cannot take effect before the issue date.';
  return errors;
}

export function caseTermination(record: CaseRecord): ISODate | null {
  return record.extendedTerminationDate ?? (record.issueDate ? terminationDate(record.issueDate) : null);
}

export interface CaseLinks {
  logs: WorkLog[];
  requests: HoursRequest[];
  deadlines: Deadline[];
}

export function linksFor(caseId: string, all: CaseLinks): CaseLinks {
  return {
    logs: all.logs.filter((l) => l.caseId === caseId),
    requests: all.requests.filter((r) => r.caseId === caseId),
    deadlines: all.deadlines.filter((d) => d.caseId === caseId),
  };
}

/** Additional hours across the case's requests, taken from the requests themselves. */
export function hoursRequested(requests: HoursRequest[]): number {
  return round1(requests.reduce((sum, r) => sum + (r.answers.hoursRequested ?? 0), 0));
}

export function hoursRemaining(record: CaseRecord): number | null {
  if (record.authorizedHours === null || record.hoursUsed === null) return null;
  return round1(record.authorizedHours - record.hoursUsed);
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Not set';
  return (Math.round(value * 100) / 100).toLocaleString('en-CA', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

export interface AttentionItem {
  caseId: string;
  severity: 'overdue' | 'soon' | 'hours' | 'setup';
  text: string;
  link: string;
}

/** Why a case deserves a look today, most pressing first. */
export function attentionFor(record: CaseRecord, links: CaseLinks, now: ISODate, soonDays = 30): AttentionItem[] {
  if (record.status === 'closed') return [];
  const items: AttentionItem[] = [];
  const link = `#/cases/${record.id}`;
  for (const deadline of links.deadlines) {
    if (deadline.completedAt) continue;
    const days = daysBetween(now, deadline.date);
    if (days < 0) items.push({ caseId: record.id, severity: 'overdue', text: `${deadline.title} was due`, link: '#/deadlines' });
    else if (days <= soonDays)
      items.push({ caseId: record.id, severity: 'soon', text: `${deadline.title} is coming up`, link: '#/deadlines' });
  }
  const remaining = hoursRemaining(record);
  if (remaining !== null && remaining < 0)
    items.push({
      caseId: record.id,
      severity: 'hours',
      text: `${formatHours(-remaining)} hours over the authorization`,
      link,
    });
  else if (remaining !== null && record.authorizedHours && remaining <= record.authorizedHours * 0.1)
    items.push({ caseId: record.id, severity: 'hours', text: `${formatHours(remaining)} authorized hours left`, link });
  if (!record.issueDate)
    items.push({ caseId: record.id, severity: 'setup', text: 'No certificate issue date, so deadlines can’t be calculated', link });
  const order = { overdue: 0, soon: 1, hours: 2, setup: 3 };
  return items.sort((a, b) => order[a.severity] - order[b.severity]);
}
