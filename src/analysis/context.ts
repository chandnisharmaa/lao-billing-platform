import type { CaseRecord, ISODate, LogEntry } from '../domain/types';
import type { RuleBook } from '../rules/rulebook';
import type { Confidence, Finding, FindingLevel, Suggestion } from './types';

export interface OtherEntry {
  logName: string;
  date: ISODate | null;
  hours: number | null;
  description: string;
}

export interface AnalysisContext {
  /** Entries in the reviewed log, with left-out ones already removed. */
  entries: LogEntry[];
  sortByDate: boolean;
  caseRecord: CaseRecord | null;
  /** Entries from other logs on the same case, to catch work that may be billed twice. */
  others: OtherEntry[];
  book: RuleBook;
  today: ISODate;
}

export interface Flag {
  entry: LogEntry | null;
  related?: LogEntry[];
  level: FindingLevel;
  issue: string;
  why: string;
  suggestion: Suggestion;
  confidence: Confidence;
  because: string;
  /** Distinguishes several flags from one check on one entry. */
  part?: string;
}

export interface Check {
  id: string;
  /** The first rule is the one the flag stands on. Turning it off turns the check off. */
  rules: string[];
  run: (context: AnalysisContext) => Flag[];
}

export function toFinding(check: Check, flag: Flag, book: RuleBook): Finding {
  let { level } = flag;
  let because = flag.because;
  // A conflict can only be confirmed against a rule that has itself been verified.
  if (level === 'conflict' && !book.isVerified(check.rules[0]!)) {
    level = 'concern';
    because = `${because} The rule behind this flag is marked for manual review, so it is not treated as confirmed.`;
  }
  return {
    key: [check.id, flag.entry?.id ?? 'log', flag.part].filter(Boolean).join('|'),
    checkId: check.id,
    entryId: flag.entry?.id ?? null,
    relatedEntryIds: flag.related?.map((e) => e.id) ?? [],
    level,
    issue: flag.issue,
    why: flag.why,
    suggestion: flag.suggestion,
    ruleIds: check.rules.filter((id) => book.isActive(id)),
    confidence: flag.confidence,
    confidenceReason: because,
  };
}
