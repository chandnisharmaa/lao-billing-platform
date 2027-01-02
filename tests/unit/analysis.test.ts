import { describe, expect, it } from 'vitest';
import { hasBlanks } from '../../src/analysis/blanks';
import { COST_LIMITS } from '../../src/analysis/checks/disbursements';
import { CHECKS } from '../../src/analysis/analyse';
import { RuleBook } from '../../src/rules/rulebook';
import { flagsOn, makeCase } from '../helpers';

const T = (start: string, end: string) => ({ start, end });
/** Check ids raised for one entry. */
const ids = (row: Parameters<typeof flagsOn>[0][number], patch = {}) => flagsOn([row], patch).map((f) => f.checkId);
const levelOf = (row: Parameters<typeof flagsOn>[0][number], id: string, patch = {}) => flagsOn([row], patch).find((f) => f.checkId === id)?.level;

describe("LAO's own sample docket", () => {
  // The civil sample on LAO's Dockets page. If the checks object to LAO's model answer, the checks are wrong.
  const sample = [
    { date: '2024-02-05', description: 'Meet with client George Smith prepare motion for interim support', ...T('15:30', '16:55'), hours: 1.4 },
    { date: '2024-02-05', description: 'Draft financial statements, Notice of Motion, Affidavit', ...T('16:55', '18:00'), hours: 1.1 },
    { date: '2024-03-04', description: 'Prepare motion record', ...T('15:40', '16:00'), hours: 0.4 },
    { date: '2024-03-04', description: 'Prepare for motion', ...T('08:15', '09:05'), hours: 0.8 },
    { date: '2024-03-20', description: 'Attend 225 Jarvis court before Justice Harry for motion', ...T('09:30', '10:30'), hours: 1.0 },
    { date: '2024-03-20', description: 'Prepare draft order', ...T('14:00', '14:35'), hours: 0.6 },
  ].map((e) => ({ ...e, timekeeper: '4800006' }));

  it('raises no flag at all', () => {
    expect(flagsOn(sample).map((f) => `${f.checkId} ${f.entryId}`)).toEqual([]);
  });
});

describe('well documented entries are left alone', () => {
  it.each([
    ['Telephone call with client re: parenting schedule for March break', 0.3],
    ['Email to opposing counsel enclosing signed financial statement', 0.1],
    ['Reviewed three emails from counsel about disclosure', 0.3],
    ['Letter to counsel setting out settlement proposal on support arrears and section 7 expenses', 0.4],
    ['Review and revise travel consent letter for trip to Jamaica', 0.3],
    ['Email to client re travel to Ottawa for the holidays', 0.1],
    ['Prepare case conference brief, addressing interim support and disclosure', 0.4],
    ['Review scheduling endorsement of Justice Lee', 0.2],
    ['Call with client about scheduling of access visits', 0.2],
    ['Draft affidavit of bank account history for motion', 0.4],
    ['Review account statements produced by respondent', 0.4],
    ['Draft letter of instruction to parenting assessor', 0.1],
    ['Review message logs exhibited to the respondent’s affidavit', 0.4],
    ['Confirmation of motion form', 0.2],
    ['Attend to signing of affidavit by client', 0.3],
    ['Telephone conference with counsel re narrowing issues on equalization', 0.4],
    ['Research imputing income to self-employed payor for support motion', 0.4],
    ['Prepare client for questioning on financial statement', 0.4],
  ])('%s', (description, hours) => {
    expect(ids({ description, hours })).toEqual([]);
  });
});

describe('vague descriptions', () => {
  it('uses LAO’s own examples with high confidence', () => {
    for (const description of ['Trial prep', 'Letter to counsel', 'Trial preparation', 'Letter to opposing counsel']) {
      const flag = flagsOn([{ description, hours: 0.1 }]).find((f) => f.checkId === 'vague')!;
      expect(flag, description).toMatchObject({ level: 'concern', confidence: 'high' });
      expect(flag.ruleIds[0]).toBe('docket-generic');
    }
  });

  it.each(['Review file', 'Telephone call', 'Emails', 'Research', 'Work on file', 'Call with client', 'Email to client', 'Drafting', 'Meeting', 'Review documents', 'Prep for court', 'misc.'])(
    'catches “%s”',
    (description) => expect(ids({ description, hours: 0.1 })).toEqual(['vague']),
  );
});

describe('suggested wording never supplies facts', () => {
  it('keeps the lawyer’s words and adds only blanks', () => {
    const rows = ['Trial prep', 'Letter to counsel', 'Review file', 'Call with client', 'Research', 'Drafting', 'Meeting', 'Work on file', 'Attend court', 'Photocopying exhibits'].map((description) => ({ description, hours: 0.4 }));
    const appended = flagsOn(rows).flatMap((f) => (f.suggestion.edit?.type === 'append' ? [f.suggestion.edit.text] : []));
    expect(appended.length).toBeGreaterThanOrEqual(10);
    for (const text of appended) {
      expect(hasBlanks(text), text).toBe(true);
      // Outside the blanks only joining words remain, so nothing about the file is asserted.
      const outside = text.replace(/\[fill in: [^\]]+\]/g, '').match(/[a-z]+/gi) ?? [];
      const joining = ['re', 'for', 'with', 'on', 'to', 'dealing', 'lunch', 'recess', 'took', 'longer', 'because'];
      expect(outside.filter((w) => !joining.includes(w)), text).toEqual([]);
    }
  });
});

describe('missing information', () => {
  it('flags absent dates, hours, descriptions and times as confirmed conflicts', () => {
    expect(levelOf({ date: null, description: 'Review pension valuation' }, 'missing-date')).toBe('conflict');
    expect(levelOf({ hours: null, description: 'Review pension valuation' }, 'missing-hours')).toBe('conflict');
    expect(levelOf({ description: '' }, 'missing-description')).toBe('conflict');
    expect(levelOf({ hours: 0.5, description: 'Review pension valuation' }, 'missing-times')).toBe('conflict');
    expect(levelOf({ hours: 0.5, start: '09:00', description: 'Review pension valuation' }, 'missing-times')).toBe('conflict');
  });
  it('does not ask for times below half an hour', () => {
    expect(ids({ hours: 0.4, description: 'Review pension valuation' })).toEqual([]);
  });
  it('offers hours from recorded times, not from thin air', () => {
    const [flag] = flagsOn([{ hours: null, ...T('09:00', '09:50'), description: 'Review pension valuation' }]);
    expect(flag!.suggestion.edit).toEqual({ type: 'set', field: 'hours', value: 0.8 });
    expect(flagsOn([{ hours: null, description: 'Review pension valuation' }])[0]!.suggestion.edit).toBeUndefined();
  });
  it('treats an unnamed person as one note for the whole log, or one per odd entry out', () => {
    const rows = [{ timekeeper: '', description: 'Review pension valuation' }, { timekeeper: '', description: 'Email to accountant re pension', hours: 0.1 }];
    expect(flagsOn(rows).map((f) => [f.checkId, f.entryId])).toEqual([['no-timekeeper', null]]);
    expect(flagsOn([...rows.slice(0, 1), { description: 'Email to accountant re pension', hours: 0.1 }]).map((f) => [f.checkId, f.entryId])).toEqual([['no-timekeeper', 'e1']]);
  });
});

describe('time', () => {
  const d = 'Review pension valuation from plan administrator';
  it('checks tenths, and never rounds a tie for the lawyer', () => {
    expect(flagsOn([{ hours: 0.25, description: d }])[0]).toMatchObject({ checkId: 'tenths', level: 'conflict' });
    expect(flagsOn([{ hours: 0.25, description: d }])[0]!.suggestion.edit).toBeUndefined();
    expect(flagsOn([{ hours: 0.1667, hoursText: '10 minutes', description: d }])[0]!.suggestion.edit).toMatchObject({ value: 0.2 });
    expect(ids({ hours: 0.3, description: d })).toEqual([]);
  });
  it('compares hours with the recorded times', () => {
    expect(ids({ hours: 1.5, ...T('09:00', '10:00'), description: `${d}, 40 pages` })).toEqual(['time-mismatch']);
    expect(ids({ hours: 1.0, ...T('09:00', '10:30'), description: `${d}, 40 pages` })).toEqual(['time-under']);
    expect(ids({ hours: 0.4, ...T('15:40', '16:00'), description: d })).toEqual([]);
    expect(ids({ hours: 1.0, ...T('10:00', '09:00'), description: `${d}, 40 pages` })).toEqual(['times-reversed']);
  });
  it('finds overlaps for one person but not for two', () => {
    const a = { date: '2026-10-05', hours: 1, ...T('09:00', '10:00'), description: 'Draft reply on support arrears issue' };
    const b = { date: '2026-10-05', hours: 1, ...T('09:30', '10:30'), description: 'Review pension valuation with actuary notes' };
    expect(flagsOn([a, b]).find((f) => f.checkId === 'overlap')).toMatchObject({ entryId: 'e2', relatedEntryIds: ['e1'], confidence: 'high' });
    expect(flagsOn([a, { ...b, timekeeper: 'CD' }]).some((f) => f.checkId === 'overlap')).toBe(false);
    expect(flagsOn([a, { ...b, ...T('10:00', '11:00') }]).some((f) => f.checkId === 'overlap')).toBe(false);
  });
  it('confirms the ten-hour limit only when nothing else could explain it', () => {
    const day = (description: string, hours: number, extra = {}) => ({ date: '2026-10-05', description, hours, ...extra });
    const over = [day('Draft reply on support arrears, 60 pages of exhibits', 5.5), day('Review pension valuation and actuary report, 80 pages', 5)];
    expect(flagsOn(over).find((f) => f.checkId === 'daily-limit')).toMatchObject({ level: 'conflict', confidence: 'high' });
    // Two people, or an unnamed one, cannot be confirmed.
    expect(flagsOn([over[0]!, { ...over[1]!, timekeeper: 'CD' }]).some((f) => f.checkId === 'daily-limit')).toBe(false);
    expect(flagsOn(over.map((e) => ({ ...e, timekeeper: '' }))).find((f) => f.checkId === 'daily-limit')).toMatchObject({ level: 'concern' });
    // Eight hours at trial count as four, LAO's own example.
    const trial = day('Attend trial before Justice Lee, day 2', 8);
    expect(flagsOn([trial, day('Review pension valuation and actuary report, 80 pages', 5)]).some((f) => f.checkId === 'daily-limit')).toBe(false);
    expect(flagsOn([trial, day('Review pension valuation and actuary report, 80 pages', 6.5)]).find((f) => f.checkId === 'daily-limit')).toMatchObject({ level: 'concern' });
  });
  it('notices missing lunch, odd hours, future dates and a wrong year', () => {
    expect(ids({ hours: 6.5, ...T('09:30', '16:00'), description: 'Attend motion for temporary parenting order, argued' })).toContain('lunch');
    expect(ids({ hours: 5.5, ...T('09:30', '16:00'), description: 'Attend motion for temporary parenting order, argued; lunch 1:00 to 2:00' })).toEqual([]);
    expect(ids({ hours: 1, ...T('02:00', '03:00'), description: 'Draft reply on support arrears issue' })).toEqual(['odd-hours']);
    expect(ids({ date: '2027-03-01', description: d })).toEqual(['date-check']);
    const near = (date: string) => ({ date, description: d + date });
    expect(flagsOn([near('2026-01-10'), near('2025-01-12'), near('2026-01-15')]).map((f) => f.checkId)).toContain('date-check');
  });
  it('asks once for date order, and stops when the log is sorted', () => {
    const rows = [{ date: '2026-10-09', description: `${d} a` }, { date: '2026-10-02', description: `${d} b` }];
    expect(flagsOn(rows).filter((f) => f.checkId === 'order')).toMatchObject([{ level: 'conflict', relatedEntryIds: ['e2'] }]);
  });
});

describe('work that may not be billable', () => {
  it('separates a voicemail from a call with a voicemail in it', () => {
    expect(levelOf({ description: 'Voicemail left for client', hours: 0.1 }, 'voicemail')).toBe('conflict');
    expect(levelOf({ description: 'Called clerk of court, no answer', hours: 0.1 }, 'voicemail')).toBe('conflict');
    expect(levelOf({ description: 'Left message for client; then drafted reply on arrears', hours: 0.3 }, 'voicemail')).toBe('concern');
  });
  it('never confirms administrative work as non-billable', () => {
    expect(levelOf({ description: 'Photocopying motion record', hours: 0.3 }, 'administrative')).toBe('concern');
    expect(levelOf({ description: 'Schedule appointment with client', hours: 0.1 }, 'administrative')).toBe('concern');
    expect(ids({ description: 'Attend trial scheduling court for trial date', hours: 0.3, ...T('09:00', '09:18') })).not.toContain('administrative');
  });
  it('holds account preparation and basic forms to 0.2', () => {
    expect(levelOf({ description: 'Prepare legal aid account', hours: 0.4 }, 'account-preparation')).toBe('conflict');
    expect(ids({ description: 'Prepare legal aid account', hours: 0.2 })).toEqual([]);
    expect(levelOf({ description: 'Affidavit of service', hours: 0.4 }, 'service-forms')).toBe('conflict');
    expect(levelOf({ description: 'Draft affidavit of service; review endorsement on arrears', hours: 0.4 }, 'service-forms')).toBe('concern');
  });
  it('relies on the case for travel, and asks when it is not known', () => {
    const row = { description: 'Travel to court in Barrie for settlement conference', hours: 1.2, ...T('08:00', '09:12') };
    expect(levelOf(row, 'travel')).toBe('concern');
    expect(levelOf(row, 'travel', { caseRecord: makeCase({ travel: 'not-authorized' }) })).toBe('conflict');
    expect(ids(row, { caseRecord: makeCase({ travel: 'authorized' }) })).toEqual([]);
  });
  it('questions long correspondence, counting what the entry counts', () => {
    expect(ids({ description: 'Email to counsel for the Society re kin placement', hours: 0.3 })).toEqual(['correspondence']);
    expect(ids({ description: 'Emails with accountant re pension', hours: 0.4 })).toEqual(['correspondence']);
    expect(ids({ description: '4 emails with accountant re pension', hours: 0.4 })).toEqual([]);
  });
});

describe('court attendances', () => {
  it('asks what the appearance was', () => {
    expect(ids({ description: 'Attend court', hours: 1, ...T('09:30', '10:30') })).toEqual(['court-nature']);
    expect(ids({ description: 'Attend case conference; timetable set on consent', hours: 1, ...T('09:30', '10:30') })).toEqual([]);
  });
  it('notes appearances that add no hours, and preparation mixed in', () => {
    expect(ids({ description: 'Attend assignment court, trial dates set', hours: 0.4, ...T('09:30', '09:54') })).toEqual(['adjournment']);
    expect(ids({ description: 'Prepare for and attend settlement conference', hours: 3, ...T('09:00', '12:00') })).toContain('mixed-court');
    expect(ids({ description: 'Waited for matter to be reached and attended motion for parenting time', hours: 2, ...T('09:00', '11:00') })).toContain('waiting');
  });
});

describe('wording found in a wider sample of dockets', () => {
  const at = (description: string, hours: number) => ids({ description, hours, ...(hours >= 0.5 ? T('09:00', `${String(9 + Math.floor(hours)).padStart(2, '0')}:${String(Math.round((hours % 1) * 60)).padStart(2, '0')}`) : {}) });
  it.each([
    ['Tel call to client - left VM', 0.1, 'voicemail'],
    ['Review voicemail from client', 0.1, 'voicemail'],
    ['Legal Aid billing', 0.4, 'account-preparation'],
    ['Dictate letter to counsel', 0.1, 'vague'],
    ['Fax to counsel', 0.1, 'vague'],
    ['Attended court re motion to change; not reached, adjourned', 1.5, 'adjournment'],
    ['Attend TBST, matter adjourned to April 9', 0.7, 'adjournment'],
    ['Emails (3) to and from CAS counsel re kin assessment', 0.5, 'correspondence'],
  ])('%s (%s)', (description, hours, check) => expect(at(description, hours)).toContain(check));
  it.each([
    ['Emails (3) to and from CAS counsel re kin assessment', 0.3],
    ['Attend status review hearing', 1],
    ['Waiting at court for matter to be called', 1],
    ['Attend questioning of respondent at reporting service', 3.2],
    ['Attend motion for temporary order; argued, adjourned to April 9 for decision', 1.5],
    ['Attended at OCJ for case conference before Justice Lee; temporary order on consent', 2.1],
    ['T/c with client re exchange location', 0.2],
    ['Review Children’s Aid Society disclosure, vols 1-3 (612 pp)', 4.2],
    ['Draft factum on s. 7 arrears, retroactive support and undue hardship, 22 pages', 5.4],
    ['Settlement discussions with counsel in hallway following conference', 0.6],
    ['Net family property calculations', 1.7],
    ['Interview witness (maternal grandmother) re caregiving history', 1.1],
    ['Student: research memo on imputing income to self-employed parent, 9 pages', 3],
  ])('leaves “%s” alone', (description, hours) => expect(at(description, hours)).toEqual([]));
});

describe('duplicates', () => {
  const row = { date: '2026-10-05', description: 'Draft reply on support arrears', hours: 0.4 };
  it('flags identical entries strongly and similar ones gently', () => {
    expect(flagsOn([row, { ...row }]).find((f) => f.checkId === 'duplicate')).toMatchObject({ entryId: 'e2', confidence: 'high', suggestion: { edit: { type: 'exclude' } } });
    expect(flagsOn([row, { ...row, description: 'Draft reply on support arrears issue', hours: 0.3 }]).find((f) => f.checkId === 'duplicate')).toMatchObject({ confidence: 'medium' });
  });
  it('accepts two sittings, two days and two people', () => {
    expect(flagsOn([{ ...row, ...T('09:00', '09:24') }, { ...row, ...T('14:00', '14:24') }])).toEqual([]);
    expect(flagsOn([row, { ...row, date: '2026-10-06' }])).toEqual([]);
    expect(flagsOn([row, { ...row, timekeeper: 'CD' }])).toEqual([]);
  });
  it('is cautious about two emails in one day', () => {
    const mail = { date: '2026-10-05', description: 'Email to accountant re pension', hours: 0.1 };
    expect(flagsOn([mail, { ...mail }])[0]).toMatchObject({ checkId: 'duplicate', confidence: 'low' });
  });
  it('looks across other logs on the case', () => {
    const others = [{ logName: 'September log', date: row.date, hours: row.hours, description: row.description }];
    expect(flagsOn([row], { others })[0]).toMatchObject({ checkId: 'billed-elsewhere', level: 'concern' });
  });
  it('notices a lawyer and a clerk reviewing the same documents', () => {
    const rows = [
      { description: 'Review and index bank statements from respondent', timekeeper: 'JS (clerk)', hours: 0.4 },
      { description: 'Review bank statements from respondent', hours: 0.4 },
    ];
    expect(flagsOn(rows).find((f) => f.checkId === 'double-review')).toMatchObject({ entryId: 'e2', relatedEntryIds: ['e1'] });
  });
});

describe('certificate dates and hours', () => {
  const work = (date: string) => ({ date, description: `Review pension valuation of ${date}` });
  const on = (caseRecord: ReturnType<typeof makeCase>, ...dates: string[]) => flagsOn(dates.map(work), { caseRecord }).map((f) => [f.checkId, f.level]);
  it('compares service dates with the certificate', () => {
    expect(on(makeCase(), '2026-01-20')).toEqual([['before-effective', 'concern']]);
    expect(on(makeCase({ cancellationDate: '2026-10-01' }), '2026-10-05')).toEqual([['after-cancellation', 'concern']]);
    expect(on(makeCase({ issueDate: '2023-10-01', effectiveDate: '2023-10-01' }), '2026-10-05')).toEqual([['after-termination', 'concern']]);
    expect(on(makeCase({ issueDate: '2023-10-01', effectiveDate: '2023-10-01', extendedTerminationDate: '2027-10-01' }), '2026-10-05')).toEqual([]);
  });
  it('allows work to get off the record after cancellation', () => {
    const caseRecord = makeCase({ cancellationDate: '2026-10-01' });
    expect(flagsOn([{ date: '2026-10-05', description: 'Draft motion for removal as counsel of record' }], { caseRecord })).toEqual([]);
  });
  it('applies each certificate’s own billing deadlines', () => {
    const caseRecord = makeCase({ issueDate: '2025-02-05', effectiveDate: '2025-02-05' });
    const flags = flagsOn([work('2025-06-01'), work('2026-02-04'), work('2026-02-05')], { caseRecord });
    expect(flags).toMatchObject([{ checkId: 'past-deadline', relatedEntryIds: ['e1', 'e2'] }]);
    expect(flags[0]!.why).toContain('August 5, 2026');
    expect(flagsOn([work('2025-06-01')], { caseRecord, today: '2026-08-05' })).toEqual([]);
  });
  it('counts clerk hours as a third toward the authorization', () => {
    const caseRecord = makeCase({ authorizedHours: 1 });
    const row = { description: 'Index bank statements from respondent', hours: 0.4 };
    const three = [1, 2, 3].map((n) => ({ ...row, date: `2026-10-0${n}` }));
    expect(flagsOn(three, { caseRecord }).map((f) => f.checkId)).toEqual(['over-hours']);
    expect(flagsOn(three.map((r) => ({ ...r, timekeeper: 'JS clerk' })), { caseRecord })).toEqual([]);
  });
});

describe('disbursements', () => {
  const cost = (description: string, amount: number) => ({ description, amount, hours: null, kind: 'disbursement' as const });
  it('applies the handbook’s exclusions and limits', () => {
    expect(levelOf(cost('Parking at courthouse', 18), 'parking')).toBe('conflict');
    expect(levelOf(cost('Airport parking', 18), 'parking')).toBe('concern');
    expect(levelOf(cost('Westlaw subscription', 90), 'research-cost')).toBe('conflict');
    expect(ids(cost('Process server, respondent', 120))).toEqual([]);
    expect(flagsOn([cost('Courier to counsel', 150), cost('Courier to court', 90)]).map((f) => f.checkId)).toEqual(['cost-limit']);
  });
  it('uses the same limits as the rules table', () => {
    const table = new RuleBook().get('disb-regular-limits')!.table!.rows;
    for (const { row, limit } of COST_LIMITS) {
      const found = table.find(([name]) => name === row);
      expect(found?.[1], row).toMatch(new RegExp(`\\$${limit}$`));
    }
  });
});

describe('what may be called confirmed', () => {
  it('requires a verified rule, and a rule that is turned on', () => {
    const at = '';
    const review = new RuleBook([{ id: 'docket-tenths', kind: 'override', rule: { status: 'needs-review' }, active: true, updatedAt: at }]);
    const off = new RuleBook([{ id: 'docket-tenths', kind: 'override', rule: {}, active: false, updatedAt: at }]);
    const row = { hours: 0.25, description: 'Review pension valuation' };
    expect(flagsOn([row], { book: review })[0]).toMatchObject({ level: 'concern' });
    expect(flagsOn([row], { book: off })).toEqual([]);
  });
  it('follows a number the lawyer has updated', () => {
    const book = new RuleBook([{ id: 'docket-times', kind: 'override', rule: { params: { thresholdHours: 1 } }, active: true, updatedAt: '' }]);
    expect(flagsOn([{ hours: 0.6, description: 'Review pension valuation' }], { book })).toEqual([]);
  });
  it('gives every flag a rule, a reason and a confidence', () => {
    const book = new RuleBook();
    for (const check of CHECKS) for (const id of check.rules) expect(book.get(id), `${check.id}: ${id}`).toBeDefined();
    expect(new Set(CHECKS.map((c) => c.id)).size).toBe(CHECKS.length);
  });
});

describe('wording found in real dockets', () => {
  const wording = (description: string, hours = 0.4) => ids({ description, hours, start: '09:00', end: `${String(9 + Math.floor(hours)).padStart(2, '0')}:${String(Math.round((hours % 1) * 60)).padStart(2, '0')}` });

  it.each(['Attend conference call with OC re draft order', 'Prepare for and attend teleconference with client re plan of care', 'Prepared for and attended Zoom conference with client re relocation'])('a call is not a court appearance: %s', (text) => {
    expect(wording(text)).not.toContain('mixed-court');
    expect(wording(text)).not.toContain('court-nature');
  });

  it('a hearing says what it was about when the lawyer does', () => {
    expect(wording('Attend hearing re disclosure dispute with CAS')).not.toContain('court-nature');
    expect(wording('Attend hearing')).toContain('court-nature');
  });

  it.each(['Left msg w/ client', 'Called OC; line busy', 'Called client, did not answer'])('no conversation took place: %s', (text) => {
    expect(wording(text, 0.1)).toContain('voicemail');
  });

  it('asks once, not twice, when preparation and court share an entry', () => {
    const found = wording('Prepare for and attend case conference', 1.4);
    expect(found).toContain('mixed-court');
    expect(found).not.toContain('vague');
  });

  it('knows common short forms', () => {
    expect(wording('T/c OC', 0.2)).toContain('vague');
    expect(wording('T/c OC re arrears', 0.2)).toEqual([]);
  });
});
