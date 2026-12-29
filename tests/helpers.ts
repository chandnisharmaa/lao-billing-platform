import { analyse, reviewLog, type ReviewSurroundings } from '../src/analysis/analyse';
import type { Finding } from '../src/analysis/types';
import { blankCase } from '../src/cases/cases';
import type { CaseRecord, EntryFields, WorkLog } from '../src/domain/types';
import { RuleBook } from '../src/rules/rulebook';

export const TODAY = '2026-12-29';

type Row = Partial<EntryFields> & { description?: string };

export function makeLog(rows: Row[], patch: Partial<WorkLog> = {}): WorkLog {
  return {
    id: 'log', name: 'Test log', fileName: 'test.csv', fileKind: 'csv', fileSize: 1, sha256: '', hasOriginalFile: false, caseId: null,
    uploadedAt: '2026-12-01T00:00:00Z', warnings: [], decisions: {}, sortByDate: false, note: '', status: 'awaiting', reviewedAt: null, history: [], isDemo: false,
    entries: rows.map((row, i) => {
      const fields: EntryFields = {
        date: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`, dateText: '', start: null, end: null, hours: 0.2,
        hoursText: row.hours === undefined ? '0.2' : String(row.hours ?? ''), timekeeper: 'AB', description: 'x', amount: null, kind: 'service', ...row,
      };
      return { id: `e${i + 1}`, position: i + 1, source: { text: '' }, original: Object.freeze({ ...fields }), current: { ...fields }, note: '', excluded: false };
    }),
    ...patch,
  };
}

export function makeCase(patch: Partial<CaseRecord> = {}): CaseRecord {
  return { ...blankCase('case'), reference: 'F-1', matterType: 'Child support', issueDate: '2026-02-05', effectiveDate: '2026-02-05', ...patch };
}

export const around = (patch: Partial<ReviewSurroundings> = {}): ReviewSurroundings => ({ caseRecord: null, others: [], book: new RuleBook(), today: TODAY, ...patch });

export function flagsOn(rows: Row[], patch: Partial<ReviewSurroundings> = {}): Finding[] {
  return analyse({ ...around(patch), sortByDate: false, entries: makeLog(rows).entries });
}

export { reviewLog };
