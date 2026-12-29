import type { ISODate } from '../domain/types';

export type RuleCategory =
  | 'dockets'
  | 'tariff'
  | 'family'
  | 'child-protection'
  | 'authorizations'
  | 'discretion'
  | 'disbursements'
  | 'travel'
  | 'deadlines'
  | 'costs'
  | 'manuals';

export type RuleArea = 'family' | 'child-protection' | 'all';

/**
 * verified: the wording was read in the official source on `lastVerified`.
 * needs-review: official sources disagree, look dated, or the lawyer marked it for a check.
 */
export type RuleStatus = 'verified' | 'needs-review';

export interface SourceDocument {
  id: string;
  title: string;
  url: string;
  /** The date the document gives for itself. */
  documentDate: string;
  kind: 'pdf' | 'page';
}

export interface RuleSource {
  /** A built-in document, or `custom` with its own title and address. */
  documentId: string;
  title?: string;
  url?: string;
  /** Section and page, in the document's own numbering. */
  locator: string;
  /** Page of the PDF file, used by the verification script. */
  pdfPage?: number;
  /** A short passage copied from the source. */
  quote?: string;
}

export interface Rule {
  id: string;
  name: string;
  category: RuleCategory;
  explanation: string;
  sources: RuleSource[];
  areas: RuleArea[];
  /** Plain-language scope, for example certificate dates. */
  appliesTo: string;
  status: RuleStatus;
  reviewNote?: string;
  lastVerified: ISODate | null;
  tags: string[];
  /** A table reproduced from the source, such as tariff maximums. */
  table?: { columns: string[]; rows: string[][] };
  /** Numbers the checks read, editable when LAO changes them. */
  params?: Record<string, number>;
  origin: 'built-in' | 'custom';
}

/** A lawyer's change to a built-in rule, or a rule they added. */
export interface RuleEdit {
  id: string;
  kind: 'override' | 'custom';
  rule: Partial<Rule>;
  active: boolean;
  updatedAt: string;
}
