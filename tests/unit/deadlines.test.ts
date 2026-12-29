import { describe, expect, it } from 'vitest';
import { billingPeriods } from '../../src/deadlines/billing';
import { toCalendar } from '../../src/deadlines/ics';
import { certificateDeadlines, compareOfficial, EVENT_TYPES, eventDeadline, toDeadline } from '../../src/deadlines/official';
import { activeReminder, deadlineState } from '../../src/deadlines/status';
import { RuleBook } from '../../src/rules/rulebook';
import { makeCase } from '../helpers';

const book = new RuleBook();
const dates = (patch: Parameters<typeof makeCase>[0]) => Object.fromEntries(certificateDeadlines(makeCase(patch), book).map((d) => [d.kind, d.date]));

describe('official deadlines', () => {
  it("match LAO's worked example and the Rules", () => {
    expect(dates({ issueDate: '2013-02-05', acknowledgedDate: '2013-02-20' })).toEqual({
      'travel-request': '2013-03-22',
      'billing-1': '2014-08-05',
      'billing-2': '2015-08-05',
      'extension-request': '2015-12-07',
      termination: '2016-02-05',
      'billing-3': '2016-08-05',
    });
  });

  it('come from each certificate, not a shared timeline', () => {
    const [a, b] = [dates({ issueDate: '2025-03-10' }), dates({ issueDate: '2025-11-28' })];
    expect(a['billing-1']).toBe('2026-09-10');
    expect(b['billing-1']).toBe('2027-05-28');
  });

  it('need an issue date, and follow extensions, cancellations and acknowledgements', () => {
    expect(certificateDeadlines(makeCase({ issueDate: null }), book)).toEqual([]);
    const extended = dates({ issueDate: '2023-05-10', acknowledgedDate: '2023-05-12', extendedTerminationDate: '2027-05-10', travel: 'authorized' });
    expect(extended).toMatchObject({ 'billing-4': '2027-11-10', termination: '2027-05-10', 'extension-request': '2027-03-11' });
    expect(extended).not.toHaveProperty('travel-request');
    const cancelled = dates({ issueDate: '2025-02-05', acknowledgedDate: '2025-02-06', cancellationDate: '2025-10-01' });
    expect(cancelled).toEqual({ 'billing-1': '2026-08-05' });
    expect(dates({ issueDate: '2026-12-01' })).toMatchObject({ acknowledge: '2027-03-01' });
  });

  it('agree with the billing periods used by the log review', () => {
    const issueDate = '2024-08-31';
    const fromOfficial = certificateDeadlines(makeCase({ issueDate }), book).filter((d) => d.kind.startsWith('billing')).map((d) => d.date);
    expect(fromOfficial).toEqual(billingPeriods(issueDate).map((p) => p.deadline));
  });

  it('stand on verified rules, and disappear when a rule is turned off', () => {
    for (const d of certificateDeadlines(makeCase({ acknowledgedDate: '2026-02-10' }), book)) expect(book.isVerified(d.ruleId), d.kind).toBe(true);
    for (const e of EVENT_TYPES) expect(book.isVerified(e.ruleId), e.id).toBe(true);
    const off = new RuleBook([{ id: 'deadline-billing', kind: 'override', rule: {}, active: false, updatedAt: '' }]);
    expect(certificateDeadlines(makeCase(), off).some((d) => d.kind.startsWith('billing'))).toBe(false);
    const changed = new RuleBook([{ id: 'deadline-billing', kind: 'override', rule: { params: { monthsAfterAnniversary: 3 } }, active: true, updatedAt: '' }]);
    expect(certificateDeadlines(makeCase({ issueDate: '2025-02-05' }), changed).find((d) => d.kind === 'billing-1')!.date).toBe('2026-05-05');
  });

  it('count from events with the right number of days', () => {
    const due = Object.fromEntries(EVENT_TYPES.map((t) => [t.id, eventDeadline(t, '2026-10-01', book)!.date]));
    expect(due).toEqual({
      'certificate-received': '2026-10-31',
      'account-submitted': '2026-10-15',
      'account-settled': '2026-11-30',
      'discretion-decision': '2026-11-30',
      'account-decision': '2026-10-31',
    });
  });

  it('start unconfirmed, and point out a certificate date that moved', () => {
    const record = makeCase({ issueDate: '2025-02-05' });
    const saved = certificateDeadlines(record, book).map((o, i) => toDeadline(o, `d${i}`, record, [30]));
    expect(saved.every((d) => !d.confirmed && d.origin === 'official' && d.caseId === record.id)).toBe(true);
    const later = { ...record, issueDate: '2025-03-05' };
    expect(compareOfficial(record, saved, book).some((c) => c.moved)).toBe(false);
    expect(compareOfficial(later, saved, book).filter((c) => c.moved).length).toBeGreaterThan(2);
    expect(compareOfficial(later, saved.map((d) => ({ ...d, confirmed: true })), book).some((c) => c.moved)).toBe(false);
  });
});

describe('status and reminders', () => {
  const d = { ...toDeadline({ kind: 'x', title: 'Due', date: '2027-01-28', basis: '', ruleId: 'deadline-billing' }, 'd', null, [60, 30, 14, 3]) };
  it('moves from upcoming to due soon to overdue to done', () => {
    expect(deadlineState(d, '2026-12-28')).toBe('upcoming');
    expect(deadlineState(d, '2026-12-29')).toBe('soon');
    expect(deadlineState(d, '2027-01-28')).toBe('soon');
    expect(deadlineState(d, '2027-01-29')).toBe('overdue');
    expect(deadlineState({ ...d, completedAt: 'x' }, '2027-01-29')).toBe('done');
  });
  it('shows the closest reminder that has been reached', () => {
    expect(activeReminder(d, '2026-11-01')).toBeNull();
    expect(activeReminder(d, '2026-12-01')).toBe(60);
    expect(activeReminder(d, '2027-01-14')).toBe(14);
    expect(activeReminder(d, '2027-01-27')).toBe(3);
    expect(activeReminder({ ...d, completedAt: 'x' }, '2027-01-27')).toBeNull();
  });
});

describe('the calendar file', () => {
  const base = toDeadline({ kind: 'x', title: 'First billing deadline', date: '2026-08-05', basis: 'Bill work; from “year one”, all of it.\nThen stop. '.repeat(3), ruleId: 'deadline-billing' }, 'abc', null, [30, 7]);
  const text = toCalendar([{ ...base, caseId: 'c' }], () => '2025-0148', new Date('2026-07-01T12:00:00Z'));
  it('is valid, folded and all-day', () => {
    expect(text.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    const whole = text.replace(/\r\n /g, '');
    expect(whole).toContain('DTSTART;VALUE=DATE:20260805\r\nDTEND;VALUE=DATE:20260806');
    expect(whole).toContain('SUMMARY:2025-0148: First billing deadline (check against certificate)');
    expect(whole).toContain('Bill work\\; from “year one”\\, all of it.\\nThen stop.');
    expect(whole.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(whole).toContain('TRIGGER:-P30D');
  });
});
