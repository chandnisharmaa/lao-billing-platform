import { describe, expect, it } from 'vitest';
import { BUILT_IN_RULES } from '../../src/rules/data';
import { DOCUMENTS } from '../../src/rules/data/documents';
import { recheckDue, RuleBook, searchRules, type RuleFilter } from '../../src/rules/rulebook';

const all: RuleFilter = { text: '', category: 'all', area: 'all', status: 'all' };

describe('built-in rules', () => {
  it('each carry a source, a location, a quotation and a check date', () => {
    for (const rule of BUILT_IN_RULES) {
      expect(rule.sources.length, rule.id).toBeGreaterThan(0);
      expect(rule.lastVerified, rule.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rule.explanation.length, rule.id).toBeGreaterThan(20);
      expect(rule.sources.some((s) => s.quote), rule.id).toBe(true);
      for (const source of rule.sources) {
        const document = DOCUMENTS.find((d) => d.id === source.documentId);
        expect(document, `${rule.id}: ${source.documentId}`).toBeDefined();
        expect(source.locator, rule.id).toBeTruthy();
        expect(new URL(document!.url).hostname).toBe('www.legalaid.on.ca');
        if (document!.kind === 'pdf') expect(source.pdfPage, `${rule.id} page`).toBeGreaterThan(0);
      }
    }
  });

  it('have unique ids and say why when they need review', () => {
    expect(new Set(BUILT_IN_RULES.map((r) => r.id)).size).toBe(BUILT_IN_RULES.length);
    for (const rule of BUILT_IN_RULES.filter((r) => r.status === 'needs-review')) expect(rule.reviewNote, rule.id).toBeTruthy();
    expect(BUILT_IN_RULES.filter((r) => r.status === 'needs-review').length).toBeGreaterThan(5);
  });

  it('cover every category the product promises', () => {
    const categories = new Set(BUILT_IN_RULES.map((r) => r.category));
    for (const c of ['tariff', 'family', 'disbursements', 'authorizations', 'discretion', 'deadlines', 'manuals']) expect(categories.has(c as never)).toBe(true);
  });
});

describe('the rule book', () => {
  it('lays edits over the built-in set and restores when they are gone', () => {
    const at = '2027-01-01T00:00:00Z';
    const book = new RuleBook([
      { id: 'docket-tenths', kind: 'override', rule: {}, active: false, updatedAt: at },
      { id: 'tariff-daily-limit', kind: 'override', rule: { params: { maxHours: 12 } }, active: true, updatedAt: at },
      { id: 'docket-order', kind: 'override', rule: { status: 'needs-review' }, active: true, updatedAt: at },
      { id: 'mine', kind: 'custom', rule: { name: 'Office rule', explanation: 'x', category: 'dockets', sources: [], areas: ['all'], appliesTo: '', status: 'needs-review', lastVerified: null, tags: [] }, active: true, updatedAt: at },
    ]);
    expect(book.isActive('docket-tenths')).toBe(false);
    expect(book.number('tariff-daily-limit', 'maxHours', 10)).toBe(12);
    expect(book.number('tariff-daily-limit', 'trialWeight', 1)).toBe(0.5);
    expect(book.isVerified('docket-order')).toBe(false);
    expect(book.get('mine')?.origin).toBe('custom');
    expect(new RuleBook().isVerified('docket-tenths')).toBe(true);
  });

  it('finds rules by any mix of words, best match first', () => {
    const { rules } = new RuleBook();
    expect(searchRules(rules, { ...all, text: 'voicemail' })[0]!.id).toBe('docket-voicemail');
    expect(searchRules(rules, { ...all, text: 'daily limit' })[0]!.id).toBe('tariff-daily-limit');
    expect(searchRules(rules, { ...all, text: 'westlaw' }).map((r) => r.id)).toEqual(['disb-research']);
    expect(searchRules(rules, { ...all, text: 'zebra' })).toEqual([]);
    expect(searchRules(rules, { ...all, area: 'child-protection', category: 'family' }).every((r) => r.areas.some((a) => a !== 'family'))).toBe(true);
  });

  it('knows when a rule is due to be checked again', () => {
    const rule = BUILT_IN_RULES[0]!;
    expect(recheckDue(rule, '2027-06-28', 6)).toBe(false);
    expect(recheckDue(rule, '2027-06-29', 6)).toBe(true);
    expect(recheckDue({ ...rule, lastVerified: null }, '2027-01-01', 6)).toBe(true);
  });
});
