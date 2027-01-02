import type { AppState } from '../persistence/store';
import type { CaseRecord, Decision, EntryFields, ISODate, LogEntry, WorkLog } from '../domain/types';
import type { RuleBook } from '../rules/rulebook';
import { BILLING_CHECKS } from './checks/billing';
import { CERTIFICATE_CHECKS } from './checks/certificate';
import { DESCRIPTION_CHECKS } from './checks/descriptions';
import { DISBURSEMENT_CHECKS } from './checks/disbursements';
import { DUPLICATE_CHECKS } from './checks/duplicates';
import { MISSING_CHECKS } from './checks/missing';
import { TIME_CHECKS } from './checks/times';
import { toFinding, type AnalysisContext, type Check, type OtherEntry } from './context';
import type { Finding, FindingLevel } from './types';

export const CHECKS: Check[] = [
  ...MISSING_CHECKS,
  ...TIME_CHECKS,
  ...DESCRIPTION_CHECKS,
  ...BILLING_CHECKS,
  ...DUPLICATE_CHECKS,
  ...CERTIFICATE_CHECKS,
  ...DISBURSEMENT_CHECKS,
];

const LEVEL_ORDER: Record<FindingLevel, number> = { conflict: 0, concern: 1, suggestion: 2 };

/** Runs every check whose rule is turned on. Deterministic: the same log gives the same flags. */
export function analyse(context: AnalysisContext): Finding[] {
  const position = new Map(context.entries.map((e) => [e.id, e.position]));
  return CHECKS.filter((check) => context.book.isActive(check.rules[0]!))
    .flatMap((check) => check.run(context).map((flag) => toFinding(check, flag, context.book)))
    .sort(
      (a, b) =>
        (a.entryId ? position.get(a.entryId)! : 0) - (b.entryId ? position.get(b.entryId)! : 0) || LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level],
    );
}

export type FindingState = 'open' | 'declined' | 'overridden' | 'resolved';

export interface ReviewItem {
  finding: Finding;
  state: FindingState;
  decision: Decision | null;
}

export interface Review {
  items: ReviewItem[];
  open: Record<FindingLevel, number> & { total: number };
}

export interface ReviewSurroundings {
  caseRecord: CaseRecord | null;
  others: OtherEntry[];
  book: RuleBook;
  today: ISODate;
}

export function surroundingsFor(log: WorkLog, state: Pick<AppState, 'cases' | 'logs'>, book: RuleBook, today: ISODate): ReviewSurroundings {
  return {
    caseRecord: state.cases.find((c) => c.id === log.caseId) ?? null,
    others: log.caseId
      ? state.logs
          .filter((l) => l.caseId === log.caseId && l.id !== log.id && l.uploadedAt <= log.uploadedAt)
          .flatMap((l) => l.entries.filter((e) => !e.excluded).map((e) => ({ logName: l.name, date: e.current.date, hours: e.current.hours, description: e.current.description })))
      : [],
    book,
    today,
  };
}

const sameFields = (a: Readonly<EntryFields>, b: EntryFields) => (Object.keys(a) as (keyof EntryFields)[]).every((key) => a[key] === b[key]);

/**
 * Compares the flags on the working copy with those on the original. A flag that has gone was
 * resolved by an edit; one that remains is open unless the lawyer declined or overrode it.
 */
export function reviewLog(log: WorkLog, around: ReviewSurroundings): Review {
  const now = analyse({ ...around, sortByDate: log.sortByDate, entries: log.entries.filter((e) => !e.excluded) });
  // Until something changes, the original gives the same flags, so there is no need to ask twice.
  const untouched = !log.sortByDate && log.entries.every((e) => !e.excluded && sameFields(e.original, e.current));
  const before = untouched
    ? now
    : analyse({
        ...around,
        sortByDate: false,
        entries: log.entries.map((e): LogEntry => ({ ...e, current: e.original as EntryFields })),
      });
  const current = new Set(now.map((f) => f.key));
  const items: ReviewItem[] = now.map((finding) => {
    const decision = log.decisions[finding.key] ?? null;
    const holds = decision && decision.kind !== 'accepted' && decision.about === finding.why;
    return { finding, decision, state: holds ? (decision.kind as 'declined' | 'overridden') : 'open' };
  });
  for (const finding of before)
    if (!current.has(finding.key)) items.push({ finding, decision: log.decisions[finding.key] ?? null, state: 'resolved' });

  const position = new Map(log.entries.map((e) => [e.id, e.position]));
  items.sort((a, b) => (position.get(a.finding.entryId ?? '') ?? 0) - (position.get(b.finding.entryId ?? '') ?? 0) || LEVEL_ORDER[a.finding.level] - LEVEL_ORDER[b.finding.level]);

  const open = { conflict: 0, concern: 0, suggestion: 0, total: 0 };
  items.filter((i) => i.state === 'open').forEach((i) => {
    open[i.finding.level] += 1;
    open.total += 1;
  });
  return { items, open };
}
