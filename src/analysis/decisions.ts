import type { EntryFields, LogEntry, WorkLog } from '../domain/types';
import type { Finding } from './types';

/** Every change to a log goes through here. Originals are never touched, and each step is recorded. */

const stamp = () => new Date().toISOString();

function record(log: WorkLog, entryId: string | null, text: string): WorkLog {
  return {
    ...log,
    status: log.status === 'awaiting' ? 'in-review' : log.status,
    history: [...log.history, { at: stamp(), entryId, text }],
  };
}

function changeEntry(log: WorkLog, id: string, change: (e: LogEntry) => LogEntry): WorkLog {
  return { ...log, entries: log.entries.map((e) => (e.id === id ? change(e) : e)) };
}

const labelOf = (log: WorkLog, entryId: string | null) => {
  const entry = log.entries.find((e) => e.id === entryId);
  return entry ? `Entry ${entry.position}` : 'Whole log';
};

export function applySuggestion(log: WorkLog, finding: Finding): WorkLog {
  const { edit } = finding.suggestion;
  if (!edit) return log;
  let next = log;
  if (edit.type === 'sort') next = { ...log, sortByDate: true };
  else if (finding.entryId) {
    next = changeEntry(log, finding.entryId, (e) => {
      switch (edit.type) {
        case 'append':
          return { ...e, current: { ...e.current, description: `${e.current.description.trim().replace(/[.;,]$/, '')}${edit.text}` } };
        case 'set':
          return { ...e, current: { ...e.current, hours: edit.value, hoursText: String(edit.value) } };
        case 'exclude':
          return { ...e, excluded: true };
        default:
          return e;
      }
    });
  }
  next = { ...next, decisions: { ...next.decisions, [finding.key]: { kind: 'accepted', note: '', at: stamp(), about: finding.why } } };
  return record(next, finding.entryId, `${labelOf(log, finding.entryId)}: accepted the suggestion for “${finding.issue}”`);
}

export function decline(log: WorkLog, finding: Finding): WorkLog {
  const next = { ...log, decisions: { ...log.decisions, [finding.key]: { kind: 'declined' as const, note: '', at: stamp(), about: finding.why } } };
  return record(next, finding.entryId, `${labelOf(log, finding.entryId)}: rejected the suggestion for “${finding.issue}”`);
}

export function override(log: WorkLog, finding: Finding, reason: string): WorkLog {
  const note = reason.trim();
  const next = { ...log, decisions: { ...log.decisions, [finding.key]: { kind: 'overridden' as const, note, at: stamp(), about: finding.why } } };
  return record(next, finding.entryId, `${labelOf(log, finding.entryId)}: overrode “${finding.issue}”. Reason: ${note}`);
}

export function reopen(log: WorkLog, finding: Finding): WorkLog {
  const { [finding.key]: _gone, ...decisions } = log.decisions;
  return record({ ...log, decisions }, finding.entryId, `${labelOf(log, finding.entryId)}: reopened “${finding.issue}”`);
}

const FIELD_LABEL: Partial<Record<keyof EntryFields, string>> = {
  date: 'date', start: 'start time', end: 'end time', hours: 'hours', timekeeper: 'person', description: 'description', amount: 'amount', kind: 'type',
};

export function editEntry(log: WorkLog, id: string, fields: Partial<EntryFields>): WorkLog {
  const entry = log.entries.find((e) => e.id === id);
  if (!entry) return log;
  const changed = (Object.keys(FIELD_LABEL) as (keyof EntryFields)[]).filter((k) => k in fields && fields[k] !== entry.current[k]);
  if (!changed.length) return log;
  const current = { ...entry.current, ...fields };
  // The text versions follow, so a corrected value is not judged by what the document said.
  if (changed.includes('date')) current.dateText = current.date ?? '';
  if (changed.includes('hours')) current.hoursText = current.hours === null ? '' : String(current.hours);
  return record(
    changeEntry(log, id, (e) => ({ ...e, current })),
    id,
    `Entry ${entry.position}: changed the ${changed.map((k) => FIELD_LABEL[k]).join(', ')}`,
  );
}

export function restoreEntry(log: WorkLog, id: string): WorkLog {
  const entry = log.entries.find((e) => e.id === id);
  if (!entry) return log;
  const decisions = Object.fromEntries(Object.entries(log.decisions).filter(([key]) => key.split('|')[1] !== id));
  return record({ ...changeEntry(log, id, (e) => ({ ...e, current: { ...e.original }, excluded: false })), decisions }, id, `Entry ${entry.position}: restored to the original`);
}

export function setExcluded(log: WorkLog, id: string, excluded: boolean): WorkLog {
  return record(changeEntry(log, id, (e) => ({ ...e, excluded })), id, `${labelOf(log, id)}: ${excluded ? 'left out of' : 'put back into'} the reviewed log`);
}

export function setEntryNote(log: WorkLog, id: string, note: string): WorkLog {
  return record(changeEntry(log, id, (e) => ({ ...e, note })), id, `${labelOf(log, id)}: ${note.trim() ? 'note saved' : 'note removed'}`);
}

export function setSorted(log: WorkLog, sortByDate: boolean): WorkLog {
  return record({ ...log, sortByDate }, null, sortByDate ? 'Reviewed log set to date order' : 'Reviewed log set to the original order');
}

export function completeReview(log: WorkLog, openFlags: number): WorkLog {
  const at = stamp();
  return record({ ...log, status: 'reviewed', reviewedAt: at }, null, `Review marked complete${openFlags ? ` with ${openFlags} open ${openFlags === 1 ? 'flag' : 'flags'}` : ''}`);
}

export function reopenReview(log: WorkLog): WorkLog {
  return record({ ...log, status: 'in-review', reviewedAt: null }, null, 'Review reopened');
}

export function isEdited(entry: LogEntry): boolean {
  return (Object.keys(FIELD_LABEL) as (keyof EntryFields)[]).some((k) => entry.current[k] !== entry.original[k]);
}

/** Entries as they will be exported: left-out ones removed, in date order if asked for. */
export function finalEntries(log: WorkLog): LogEntry[] {
  const kept = log.entries.filter((e) => !e.excluded);
  if (!log.sortByDate) return kept;
  return [...kept].sort((a, b) => (a.current.date ?? '9999').localeCompare(b.current.date ?? '9999') || (a.current.date === b.current.date ? startOrder(a, b) : 0) || a.position - b.position);
}

/** Within a day, by start time only when both entries have one. */
function startOrder(a: LogEntry, b: LogEntry): number {
  return a.current.start && b.current.start ? a.current.start.localeCompare(b.current.start) : 0;
}

