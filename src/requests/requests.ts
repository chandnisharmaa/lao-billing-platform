import { hasBlanks, blank } from '../analysis/blanks';
import { isCourtAttendance, actions } from '../analysis/text';
import { finalEntries } from '../analysis/decisions';
import { round1 } from '../cases/cases';
import { formatDate } from '../deadlines/dates';
import type { CaseRecord, DraftSection, HoursRequest, RequestAnswers, WorkItem, WorkLog } from '../domain/types';
import { answersFingerprint, composeDraft, countBlanks } from './compose';

export function blankAnswers(): RequestAnswers {
  return {
    route: 'authorization', area: 'family', matterType: '', certificateNumber: '', authorizedHours: null, hoursUsed: null, hoursRequested: null,
    authorizationsSought: 'unanswered', narrative: '', issues: '', factors: [], otherComplexity: '', unforeseen: '', completed: [], remaining: [],
    courtAttendances: '', progress: '', whyInsufficient: '', whyNecessary: '', clientOfModestMeans: '',
  };
}

export function newRequest(id: string, caseRecord: CaseRecord | null): HoursRequest {
  const now = new Date().toISOString();
  const answers = blankAnswers();
  if (caseRecord)
    Object.assign(answers, {
      area: caseRecord.area,
      matterType: caseRecord.matterType,
      certificateNumber: caseRecord.certificateNumber,
      authorizedHours: caseRecord.authorizedHours,
      hoursUsed: caseRecord.hoursUsed,
    });
  return {
    id,
    title: caseRecord ? `Hours request, ${caseRecord.reference}` : 'Hours request',
    caseId: caseRecord?.id ?? null,
    logId: null,
    answers,
    sections: [],
    generatedFrom: null,
    approval: null,
    status: 'collecting',
    isDemo: caseRecord?.isDemo ?? false,
    createdAt: now,
    updatedAt: now,
  };
}

const touch = (r: HoursRequest): HoursRequest => ({ ...r, updatedAt: new Date().toISOString() });

/** Any change to the substance withdraws approval. Approval covers the exact text that was read. */
const unapproved = (r: HoursRequest): HoursRequest => ({ ...r, approval: null, status: r.sections.length ? 'drafting' : 'collecting' });

export function setAnswers(r: HoursRequest, patch: Partial<RequestAnswers>): HoursRequest {
  return touch(unapproved({ ...r, answers: { ...r.answers, ...patch } }));
}

export function isOutdated(r: HoursRequest): boolean {
  return r.sections.length > 0 && r.generatedFrom !== answersFingerprint(r.answers);
}

/** Writes or refreshes the draft. Sections the lawyer rewrote are kept, and must be read again. */
export function generateDraft(r: HoursRequest): HoursRequest {
  const existing = new Map(r.sections.map((s) => [s.id, s]));
  const sections: DraftSection[] = composeDraft(r.answers).map((s) => {
    const before = existing.get(s.id);
    if (before?.edited) return { ...before, heading: s.heading, reviewed: false };
    return { ...s, reviewed: before ? before.reviewed && before.body === s.body : false, edited: false };
  });
  return touch({ ...r, sections, generatedFrom: answersFingerprint(r.answers), approval: null, status: 'drafting' });
}

function changeSection(r: HoursRequest, id: string, change: (s: DraftSection) => DraftSection): HoursRequest {
  return { ...r, sections: r.sections.map((s) => (s.id === id ? change(s) : s)) };
}

export function editSection(r: HoursRequest, id: string, body: string): HoursRequest {
  const current = r.sections.find((s) => s.id === id);
  if (!current || current.body === body) return r;
  return touch(unapproved(changeSection(r, id, (s) => ({ ...s, body, edited: true, reviewed: false }))));
}

export function resetSection(r: HoursRequest, id: string): HoursRequest {
  const fresh = composeDraft(r.answers).find((s) => s.id === id);
  return fresh ? touch(unapproved(changeSection(r, id, (s) => ({ ...s, body: fresh.body, edited: false, reviewed: false })))) : r;
}

export function removeSection(r: HoursRequest, id: string): HoursRequest {
  return touch(unapproved({ ...r, sections: r.sections.filter((s) => s.id !== id) }));
}

export function markReviewed(r: HoursRequest, id: string, reviewed: boolean): HoursRequest {
  const section = r.sections.find((s) => s.id === id);
  // A section with blanks is not finished, so it cannot be ticked off as read.
  if (!section || (reviewed && hasBlanks(section.body))) return r;
  return touch({ ...unapproved(changeSection(r, id, (s) => ({ ...s, reviewed }))) });
}

export function approvalBlockers(r: HoursRequest): string[] {
  const blockers: string[] = [];
  if (!r.sections.length) return ['Write the draft first.'];
  if (isOutdated(r)) blockers.push('Your answers changed after the draft was written. Update the draft.');
  const blanks = countBlanks(r.sections);
  if (blanks) blockers.push(`Complete or remove ${blanks} ${blanks === 1 ? 'blank' : 'blanks'}.`);
  const unread = r.sections.filter((s) => !s.reviewed).length;
  if (unread) blockers.push(`Read ${unread} more ${unread === 1 ? 'section' : 'sections'} and mark ${unread === 1 ? 'it' : 'each one'} as reviewed.`);
  if (r.sections.some((s) => !s.body.trim())) blockers.push('Remove or complete the empty section.');
  return blockers;
}

export function approve(r: HoursRequest, name: string): HoursRequest {
  if (!name.trim() || approvalBlockers(r).length) return r;
  return touch({ ...r, approval: { name: name.trim(), at: new Date().toISOString() }, status: 'approved' });
}

export const canExport = (r: HoursRequest): boolean => r.approval !== null && approvalBlockers(r).length === 0;

/* ------------------------------------------- facts taken from a work log */

/** Court attendances as the log records them. What came of each is left for the lawyer to write. */
export function courtLinesFrom(log: WorkLog): string {
  return finalEntries(log)
    .filter((e) => e.current.kind === 'service' && isCourtAttendance(e.current.description))
    .map((e) => {
      const { date, hours, description } = e.current;
      return `${date ? formatDate(date) : 'Undated'}${hours === null ? '' : ` (${hours} hours)`}: ${description.trim().replace(/[.;]$/, '')}. ${blank('purpose and outcome, if not already stated')}`;
    })
    .join('\n');
}

const KINDS: [string, (text: string) => boolean][] = [
  ['Court attendances', isCourtAttendance],
  ['Drafting and preparation', (t) => actions(t).includes('draft')],
  ['Research', (t) => actions(t).includes('research')],
  ['Reviewing documents', (t) => actions(t).includes('review')],
  ['Calls and meetings', (t) => actions(t).some((a) => a === 'call' || a === 'meet')],
  ['Correspondence', (t) => actions(t).includes('correspond')],
];

/** Hours in the log added up by kind of work. Reasons are left blank. */
export function workItemsFrom(log: WorkLog, id: () => string): WorkItem[] {
  const totals = new Map<string, { hours: number; count: number }>();
  for (const e of finalEntries(log)) {
    if (e.current.kind !== 'service' || e.current.hours === null) continue;
    const kind = KINDS.find(([, test]) => test(e.current.description))?.[0] ?? 'Other work';
    const t = totals.get(kind) ?? { hours: 0, count: 0 };
    totals.set(kind, { hours: t.hours + e.current.hours, count: t.count + 1 });
  }
  return [...KINDS.map(([k]) => k), 'Other work']
    .filter((k) => totals.has(k))
    .map((k) => ({ id: id(), task: `${k} (${totals.get(k)!.count} ${totals.get(k)!.count === 1 ? 'entry' : 'entries'})`, hours: round1(totals.get(k)!.hours), reason: '' }));
}
