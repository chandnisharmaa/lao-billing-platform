import type { CaseRecord } from '../domain/types';
import { store } from './store';

/** Deletions that span several collections. */

export function deleteLog(id: string) {
  const requests = store.getState().requests.filter((r) => r.logId === id);
  void store.putMany({ requests: requests.map((r) => ({ ...r, logId: null })) });
  return store.remove({ logs: [id], files: [id] });
}

/** Deletes a case. Linked work is either deleted with it or kept and unlinked. */
export function deleteCase(record: CaseRecord, linked: 'delete' | 'keep') {
  const { logs, requests, deadlines } = store.getState();
  const ofCase = <T extends { caseId: string | null }>(items: T[]) => items.filter((i) => i.caseId === record.id);
  if (linked === 'delete') {
    const logIds = ofCase(logs).map((l) => l.id);
    return store.remove({
      cases: [record.id],
      logs: logIds,
      files: logIds,
      requests: ofCase(requests).map((r) => r.id),
      deadlines: ofCase(deadlines).map((d) => d.id),
    });
  }
  void store.putMany({
    logs: ofCase(logs).map((l) => ({ ...l, caseId: null })),
    requests: ofCase(requests).map((r) => ({ ...r, caseId: null })),
    deadlines: ofCase(deadlines).map((d) => ({ ...d, caseId: null })),
  });
  return store.remove({ cases: [record.id] });
}

export function deleteDemo() {
  const s = store.getState();
  const demo = <T extends { id: string; isDemo: boolean }>(items: T[]) => items.filter((i) => i.isDemo).map((i) => i.id);
  const logIds = demo(s.logs);
  return store.remove({
    cases: demo(s.cases),
    logs: logIds,
    files: logIds,
    requests: demo(s.requests),
    deadlines: demo(s.deadlines),
    activity: demo(s.activity),
  });
}
