import type { ISODate } from '../domain/types';
import { addMonths } from '../deadlines/dates';
import { BUILT_IN_RULES } from './data';
import { documentById } from './data/documents';
import type { Rule, RuleCategory, RuleEdit, RuleSource } from './types';

export const CATEGORY_LABEL: Record<RuleCategory, string> = {
  dockets: 'Dockets and records',
  tariff: 'Tariff and rates',
  family: 'Family law billing',
  'child-protection': 'Child protection billing',
  authorizations: 'Authorizations',
  discretion: 'Discretion requests',
  disbursements: 'Disbursements',
  travel: 'Travel',
  deadlines: 'Deadlines',
  costs: 'Costs and client money',
  manuals: 'Manuals',
};

export interface BookRule extends Rule {
  active: boolean;
  /** True when the lawyer has changed a built-in rule. */
  edited: boolean;
}

/**
 * The rules in force for this lawyer: the built-in set with their own edits and additions laid
 * over it. The checks read everything from here, so turning a rule off, marking it for review
 * or changing one of its numbers changes the review straight away.
 */
export class RuleBook {
  readonly rules: BookRule[];
  private readonly byId: Map<string, BookRule>;

  constructor(edits: RuleEdit[] = [], builtIn: Rule[] = BUILT_IN_RULES) {
    const overrides = new Map(edits.filter((e) => e.kind === 'override').map((e) => [e.id, e]));
    this.rules = builtIn.map((rule) => {
      const edit = overrides.get(rule.id);
      if (!edit) return { ...rule, active: true, edited: false };
      const params = rule.params ? { ...rule.params, ...edit.rule.params } : undefined;
      return { ...rule, ...edit.rule, ...(params ? { params } : {}), id: rule.id, origin: 'built-in', active: edit.active, edited: true };
    });
    for (const edit of edits)
      if (edit.kind === 'custom') this.rules.push({ ...(edit.rule as Rule), id: edit.id, origin: 'custom', active: edit.active, edited: false });
    this.byId = new Map(this.rules.map((r) => [r.id, r]));
  }

  get(id: string): BookRule | undefined {
    return this.byId.get(id);
  }

  isActive(id: string): boolean {
    return this.byId.get(id)?.active ?? false;
  }

  /** Whether a rule can support a "confirmed" flag. */
  isVerified(id: string): boolean {
    const rule = this.byId.get(id);
    return Boolean(rule?.active && rule.status === 'verified');
  }

  number(id: string, name: string, fallback: number): number {
    const value = this.byId.get(id)?.params?.[name];
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  }
}

export function recheckDue(rule: Rule, now: ISODate, months: number): boolean {
  return !rule.lastVerified || addMonths(rule.lastVerified, months) <= now;
}

export interface RuleFilter {
  text: string;
  category: RuleCategory | 'all';
  area: 'all' | 'family' | 'child-protection';
  status: 'all' | 'verified' | 'needs-review' | 'mine';
}

const fold = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'");

/** Every word must appear somewhere in the rule. Matches in the name come first. */
export function searchRules(rules: BookRule[], filter: RuleFilter): BookRule[] {
  const terms = fold(filter.text).split(/\s+/).filter(Boolean);
  return rules
    .filter((r) => filter.category === 'all' || r.category === filter.category)
    .filter((r) => filter.area === 'all' || r.areas.includes('all') || r.areas.includes(filter.area))
    .filter((r) =>
      filter.status === 'all' ? true : filter.status === 'mine' ? r.origin === 'custom' || r.edited : r.status === filter.status,
    )
    .map((rule) => {
      const name = fold(rule.name);
      const body = fold(
        [
          rule.explanation,
          rule.reviewNote,
          rule.appliesTo,
          ...rule.tags,
          ...rule.sources.flatMap((s) => [s.locator, s.quote, documentById(s.documentId)?.title]),
          ...(rule.table?.rows.flat() ?? []),
        ].join(' '),
      );
      const hits = terms.map((t) => (name.includes(t) ? 2 : body.includes(t) ? 1 : 0));
      return { rule, score: hits.includes(0) ? -1 : hits.reduce<number>((a, b) => a + b, 0) };
    })
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.rule);
}

export interface Citation {
  title: string;
  locator: string;
  documentDate: string;
  /** Opens at the cited page of a PDF. Empty when the source has no safe web address. */
  url: string;
  quote?: string;
}

export function cite(source: RuleSource): Citation {
  const document = documentById(source.documentId);
  const base = document?.url ?? source.url ?? '';
  return {
    title: document?.title ?? source.title ?? 'Source not named',
    locator: source.locator,
    documentDate: document?.documentDate ?? '',
    url: isWebAddress(base) ? (source.pdfPage ? `${base}#page=${source.pdfPage}` : base) : '',
    ...(source.quote ? { quote: source.quote } : {}),
  };
}

/** Only ordinary web links, so an imported rule cannot carry a script. */
export function isWebAddress(text: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(text).protocol);
  } catch {
    return false;
  }
}

export type RuleErrors = Partial<Record<'name' | 'explanation' | 'url' | 'lastVerified', string>>;

/** A rule can be called verified only with a source someone can open and a date it was read. */
export function validateRule(rule: Pick<Rule, 'name' | 'explanation' | 'status' | 'lastVerified' | 'sources'>, now: ISODate): RuleErrors {
  const errors: RuleErrors = {};
  if (!rule.name.trim()) errors.name = 'Give the rule a name.';
  if (!rule.explanation.trim()) errors.explanation = 'Explain the rule in a sentence or two.';
  const custom = rule.sources.find((s) => s.documentId === 'custom');
  if (custom?.url && !isWebAddress(custom.url)) errors.url = 'Enter a full web address starting with https://';
  if (rule.lastVerified && rule.lastVerified > now) errors.lastVerified = 'The date can’t be in the future.';
  if (rule.status === 'verified') {
    if (!rule.sources.some((s) => cite(s).url)) errors.url ??= 'A verified rule needs a source link. Without one, leave it as needing review.';
    if (!rule.lastVerified) errors.lastVerified = 'Enter the date you read it in the source.';
  }
  return errors;
}
