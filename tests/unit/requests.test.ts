import { describe, expect, it } from 'vitest';
import { findBlanks, splitBlanks } from '../../src/analysis/blanks';
import type { RequestAnswers, RequestRoute } from '../../src/domain/types';
import { extractDocument } from '../../src/documents/extract';
import { requestDocx, requestText } from '../../src/exports/requestExport';
import { reviewAnswers } from '../../src/requests/check';
import { composeDraft, draftText } from '../../src/requests/compose';
import { FACTORS, ROUTES } from '../../src/requests/factors';
import * as R from '../../src/requests/requests';
import { RuleBook } from '../../src/rules/rulebook';
import { makeCase, makeLog } from '../helpers';

const routes = Object.keys(ROUTES) as RequestRoute[];
const full: RequestAnswers = {
  ...R.blankAnswers(),
  route: 'discretion', matterType: 'Child support', certificateNumber: 'C-100', authorizedHours: 25, hoursUsed: 31.5, hoursRequested: 6.5, authorizationsSought: 'yes',
  narrative: 'Application for child support against a self-employed payor', issues: 'Imputed income and arrears.',
  factors: [{ factorId: 'disclosure', detail: '640 pages of bank and corporate records arrived in two parts after the first conference' }],
  unforeseen: 'The respondent changed counsel in June', completed: [{ id: '1', task: 'Review of corporate records', hours: 4, reason: 'The records were unsorted' }, { id: '2', task: 'Motion to compel disclosure', hours: 2.5, reason: 'Two requests went unanswered' }],
  courtAttendances: 'June 12, 2026: motion to compel; granted on consent.', progress: 'Income was agreed at the settlement conference', whyInsufficient: 'The support authorization was used up before the second disclosure arrived',
  clientOfModestMeans: 'The arrears in issue were several times the cost of the work',
};

describe('the draft only says what the lawyer said', () => {
  /** Every word the composer may add by itself. Anything new here is a decision, not an accident. */
  const SCAFFOLD = new Set(
    `this is a request for additional hour hours by way of added authorization on the certificate discretionary increase under section 70 legal aid services rules mid-level case management budget 62
     matter family law child protection cyfsa issues authorizes have has been used that more than leaves full all available authorizations requested developments could not be foreseen other complexity total listed estimated
     work above comes to remaining`.split(/\s+/),
  );
  const LABELS = FACTORS.flatMap((f) => f.label.toLowerCase().match(/[a-z0-9’'-]+/g) ?? []);
  const wordsOf = (text: string) => text.toLowerCase().match(/[a-z0-9’'.-]*[a-z0-9]/g) ?? [];

  it.each(routes)('with nothing filled in, %s is all blanks and joining words', (route) => {
    for (const s of composeDraft({ ...R.blankAnswers(), route, factors: [{ factorId: 'disclosure', detail: '' }] })) {
      expect(findBlanks(s.body).length, s.id).toBeGreaterThan(0);
      const outside = splitBlanks(s.body).filter((p) => !p.blank).map((p) => p.text).join(' ');
      expect(wordsOf(outside).filter((w) => !SCAFFOLD.has(w) && !LABELS.includes(w)), s.id).toEqual([]);
    }
  });

  it.each(routes)('with everything filled in, %s adds no words of its own', (route) => {
    const answers = { ...full, route, remaining: [{ id: '3', task: 'Settlement conference', hours: 5, reason: 'Arrears remain open' }], whyNecessary: 'Nothing else will resolve arrears' };
    const given = new Set(wordsOf(JSON.stringify(answers).replace(/\\n|[{}[\]":,]/g, ' ')));
    const text = draftText(composeDraft(answers).map((s) => ({ ...s, heading: '' })));
    const numbers = /^[\d.]+$/;
    expect(wordsOf(text).filter((w) => !given.has(w) && !SCAFFOLD.has(w) && !LABELS.includes(w) && !numbers.test(w))).toEqual([]);
    expect(findBlanks(text)).toEqual([]);
  });

  it('gets the arithmetic right', () => {
    const body = (patch: Partial<RequestAnswers>, id: string) => composeDraft({ ...full, ...patch }).find((s) => s.id === id)!.body;
    expect(body({}, 'insufficient')).toContain('25.0 hours. 31.5 hours have been used. That is 6.5 hours more');
    expect(body({ hoursUsed: 20 }, 'insufficient')).toContain('That leaves 5.0 hours');
    expect(body({}, 'completed')).toContain('Total listed: 6.5 hours.');
    expect(body({ hoursUsed: 25.3, authorizedHours: 25.1 }, 'insufficient')).toContain('0.2 hours more');
  });

  it('covers what the request must explain, in order', () => {
    expect(composeDraft(full).map((s) => s.id)).toEqual(['request', 'case', 'insufficient', 'workload', 'completed', 'court', 'progress', 'justification']);
    expect(composeDraft({ ...full, route: 'authorization', courtAttendances: '', progress: '' }).map((s) => s.id)).toEqual(['request', 'case', 'insufficient', 'workload', 'completed', 'remaining', 'justification']);
  });
});

describe('approval', () => {
  const drafted = () => R.generateDraft(R.setAnswers(R.newRequest('r', null), full));
  const readAll = (r: ReturnType<typeof drafted>) => r.sections.reduce((acc, s) => R.markReviewed(acc, s.id, true), r);

  it('needs every section read, no blanks and a name', () => {
    let r = drafted();
    expect(R.approve(r, 'A. Lawyer').approval).toBeNull();
    r = readAll(r);
    expect(R.approve(r, '  ').approval).toBeNull();
    r = R.approve(r, 'A. Lawyer');
    expect(r).toMatchObject({ status: 'approved', approval: { name: 'A. Lawyer' } });
    expect(R.canExport(r)).toBe(true);
  });

  it('cannot be given while a blank remains', () => {
    let r = R.generateDraft(R.setAnswers(R.newRequest('r', null), { ...full, progress: '' }));
    r = readAll(r);
    expect(r.sections.find((s) => s.id === 'progress')!.reviewed).toBe(false);
    expect(R.approvalBlockers(r).join(' ')).toMatch(/1 blank/);
    expect(R.approve(r, 'A. Lawyer').approval).toBeNull();
  });

  it('is withdrawn by any later change to the text or the answers', () => {
    const approved = R.approve(readAll(drafted()), 'A. Lawyer');
    expect(R.editSection(approved, 'case', 'New text').approval).toBeNull();
    expect(R.setAnswers(approved, { hoursRequested: 7 }).approval).toBeNull();
    expect(R.removeSection(approved, 'court').approval).toBeNull();
    expect(R.isOutdated(R.setAnswers(approved, { hoursRequested: 7 }))).toBe(true);
  });

  it('stands in front of every export', async () => {
    const r = readAll(drafted());
    expect(() => requestDocx(r)).toThrow();
    expect(() => requestText(r)).toThrow();
    const approved = R.approve(r, 'A. Lawyer');
    const doc = await extractDocument(requestDocx(approved), 'r.docx');
    const text = doc.lines.map((l) => l.text).join('\n');
    expect(text).toContain('Why the authorized hours were not enough');
    expect(text).toContain('640 pages of bank and corporate records');
    expect(text).toMatch(/Reviewed and approved by A\. Lawyer/);
  });

  it('keeps sections the lawyer rewrote when the draft is updated', () => {
    let r = R.editSection(drafted(), 'case', 'My own account of the case.');
    r = R.generateDraft(R.setAnswers(r, { narrative: 'Changed', hoursRequested: 7 }));
    expect(r.sections.find((s) => s.id === 'case')).toMatchObject({ body: 'My own account of the case.', edited: true, reviewed: false });
    expect(r.sections.find((s) => s.id === 'request')!.body).toContain('7.0 additional hours');
    expect(R.resetSection(r, 'case').sections.find((s) => s.id === 'case')!.body).toContain('Changed.');
  });
});

describe('advice on the answers', () => {
  const ids = (patch: Partial<RequestAnswers>) => reviewAnswers({ ...full, ...patch }).map((n) => n.id);
  it('is quiet when the answers fit together', () => expect(ids({})).toEqual([]));
  it('points to what LAO asks for on each route', () => {
    expect(ids({ authorizationsSought: 'no' })).toContain('authorizations');
    expect(ids({ remaining: [{ id: 'x', task: 'Trial', hours: 5, reason: '' }] })).toContain('future-work');
    expect(ids({ hoursRequested: 9 })).toEqual(expect.arrayContaining(['more-than-over', 'sum']));
    expect(ids({ factors: [{ factorId: 'disclosure', detail: 'Voluminous' }] })).toContain('thin-disclosure');
    expect(ids({ factors: [{ factorId: 'disclosure', detail: 'A great deal of bank and corporate records arrived late' }] })).toContain('disclosure-volume');
    expect(ids({ route: 'case-management' })).toContain('mostly-done');
    expect(ids({ area: 'child-protection', matterType: 'Openness application' })).toContain('no-discretion');
  });
  it('cites rules that exist', () => {
    const book = new RuleBook();
    for (const info of Object.values(ROUTES)) for (const id of info.ruleIds) expect(book.get(id), id).toBeDefined();
    for (const note of reviewAnswers({ ...R.blankAnswers(), route: 'discretion' })) if (note.ruleId) expect(book.get(note.ruleId)).toBeDefined();
  });
});

describe('facts from a case or log', () => {
  it('starts from the case without guessing the hours to ask for', () => {
    const r = R.newRequest('r', makeCase({ authorizedHours: 25, hoursUsed: 30 }));
    expect(r.answers).toMatchObject({ matterType: 'Child support', authorizedHours: 25, hoursUsed: 30, hoursRequested: null });
  });
  it('copies attendances word for word and leaves the outcome open', () => {
    const log = makeLog([
      { date: '2026-03-12', hours: 2.5, description: 'Attend case conference before Justice Lee' },
      { date: '2026-03-13', hours: 1.2, description: 'Draft offer to settle' },
      { date: '2026-03-14', hours: 0.3, description: 'Telephone call with client re offer' },
    ]);
    expect(R.courtLinesFrom(log)).toBe('March 12, 2026 (2.5 hours): Attend case conference before Justice Lee. [fill in: purpose and outcome, if not already stated]');
    let n = 0;
    expect(R.workItemsFrom(log, () => String((n += 1))).map((i) => [i.task, i.hours, i.reason])).toEqual([
      ['Court attendances (1 entry)', 2.5, ''], ['Drafting and preparation (1 entry)', 1.2, ''], ['Calls and meetings (1 entry)', 0.3, ''],
    ]);
  });
});
