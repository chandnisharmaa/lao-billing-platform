import type { EntryFields } from '../domain/types';

/**
 * conflict: the entry, as written, conflicts with a verified LAO rule or instruction.
 * concern: the entry may conflict, but the answer depends on facts the log does not show.
 * suggestion: no rule is engaged; clearer documentation would help.
 */
export type FindingLevel = 'conflict' | 'concern' | 'suggestion';

export type Confidence = 'high' | 'medium' | 'low';

/** An edit the lawyer can accept. Operations compose, so two suggestions on one entry can both apply. */
export type SuggestionEdit =
  | { type: 'append'; text: string }
  | { type: 'set'; field: 'hours'; value: number }
  | { type: 'exclude' }
  | { type: 'sort' };

export interface Suggestion {
  text: string;
  edit?: SuggestionEdit;
}

export interface Finding {
  /** Stable across re-runs so decisions stay attached. */
  key: string;
  checkId: string;
  entryId: string | null;
  relatedEntryIds: string[];
  level: FindingLevel;
  issue: string;
  why: string;
  suggestion: Suggestion;
  ruleIds: string[];
  confidence: Confidence;
  confidenceReason: string;
}

export type FieldName = keyof EntryFields;
