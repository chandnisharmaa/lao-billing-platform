import { afterEach, describe, expect, it } from 'vitest';
import { reviewLog, surroundingsFor } from '../../src/analysis/analyse';
import { BackupError, readBackup, writeBackup } from '../../src/persistence/backup';
import { deleteCase, deleteDemo } from '../../src/persistence/actions';
import { store } from '../../src/persistence/store';
import { loadDemo } from '../../src/demo/demo';
import { RuleBook } from '../../src/rules/rulebook';
import { today } from '../../src/deadlines/dates';

afterEach(() => store.deleteEverything());

describe('demonstration data', () => {
  it('is labelled throughout and shows each kind of flag', async () => {
    await store.load();
    await loadDemo();
    const s = store.getState();
    for (const list of [s.cases, s.logs, s.requests, s.deadlines]) {
      expect(list.length).toBeGreaterThan(0);
      expect(list.every((r) => r.isDemo)).toBe(true);
    }
    expect(s.cases.every((c) => c.reference.startsWith('DEMO-'))).toBe(true);
    const log = s.logs.find((l) => l.status === 'awaiting')!;
    const { open } = reviewLog(log, surroundingsFor(log, s, new RuleBook(), today()));
    expect(open.conflict).toBeGreaterThan(3);
    expect(open.concern).toBeGreaterThan(3);
    const reviewed = s.logs.find((l) => l.status === 'reviewed')!;
    expect(reviewLog(reviewed, surroundingsFor(reviewed, s, new RuleBook(), today())).open.total).toBe(0);
  });

  it('is removed without touching the lawyer’s own records', async () => {
    await store.load();
    await loadDemo();
    const mine = { ...store.getState().cases[0]!, id: 'mine', reference: 'REAL-1', isDemo: false };
    await store.put('cases', mine);
    await deleteDemo();
    const s = store.getState();
    expect(s.cases.map((c) => c.reference)).toEqual(['REAL-1']);
    expect([s.logs.length, s.requests.length, s.deadlines.length, (await store.getAllFiles()).length]).toEqual([0, 0, 0, 0]);
  });
});

describe('deleting a case', () => {
  it('takes linked records with it, or leaves them unlinked', async () => {
    await store.load();
    await loadDemo();
    const [first, second] = store.getState().cases;
    await deleteCase(first!, 'delete');
    expect(store.getState().logs.some((l) => l.caseId === first!.id)).toBe(false);
    const kept = store.getState().logs.length;
    await deleteCase(second!, 'keep');
    const s = store.getState();
    expect(s.logs).toHaveLength(kept);
    expect([...s.logs, ...s.deadlines, ...s.requests].some((r) => r.caseId === second!.id)).toBe(false);
  });
});

describe('backup', () => {
  it('restores everything exactly, original files included', async () => {
    await store.load();
    await loadDemo();
    const before = structuredClone(store.getState());
    const files = await store.getAllFiles();
    const json = writeBackup(store.getState(), files);
    await store.deleteEverything();
    const { data, skipped } = readBackup(json);
    expect(skipped).toBe(0);
    expect(data.cases).toEqual(before.cases);
    expect(data.logs).toEqual(before.logs);
    expect(data.requests).toEqual(before.requests);
    expect(data.deadlines).toEqual(before.deadlines);
    expect(data.files.map((f) => [f.id, f.bytes.byteLength])).toEqual(files.map((f) => [f.id, f.bytes.byteLength]));
    expect(new Uint8Array(data.files[0]!.bytes)).toEqual(new Uint8Array(files[0]!.bytes));
  });

  it('says so when originals were left out', async () => {
    await store.load();
    await loadDemo();
    const { data } = readBackup(writeBackup(store.getState(), []));
    expect(data.logs.every((l) => !l.hasOriginalFile)).toBe(true);
  });

  it('refuses files that are not backups', () => {
    for (const bad of ['', 'not json', '[]', '{}', '{"format":"other","version":1}', '{"format":"tenths-backup","version":99}']) expect(() => readBackup(bad), bad).toThrow(BackupError);
  });

  it('still restores backups made under the earlier name', () => {
    const { data } = readBackup(JSON.stringify({ format: 'owed-backup', version: 1, cases: [{ id: 'a', reference: 'OLD-1' }] }));
    expect(data.cases[0]!.reference).toBe('OLD-1');
  });

  it('checks every field and skips records that make no sense', () => {
    const { data, skipped } = readBackup(
      JSON.stringify({
        format: 'tenths-backup',
        version: 1,
        cases: [{ id: 'a', reference: 'A', issueDate: '2026-02-31', authorizedHours: 'lots', extra: { x: 1 }, travel: 'maybe' }, { id: 'b' }, 'nonsense'],
        deadlines: [{ id: 'd', title: 'Due', date: 'soon' }],
        requests: [{ id: 'r', answers: { narrative: 5, route: 'x' }, status: 'approved', sections: [{ heading: 'H', body: 7 }] }],
        ruleEdits: [{ id: 'c', kind: 'custom', rule: { name: 'Mine', sources: [{ documentId: 'custom', url: 'javascript:alert(1)' }] } }],
      }),
    );
    expect(skipped).toBe(3);
    expect(data.cases[0]).toMatchObject({ issueDate: null, authorizedHours: null, travel: 'unknown' });
    expect(data.cases[0]).not.toHaveProperty('extra');
    // An "approved" request with no approval on record goes back to a draft.
    expect(data.requests[0]).toMatchObject({ status: 'drafting', approval: null, answers: { narrative: '', route: 'authorization' } });
    expect(new RuleBook(data.ruleEdits).get('c')!.status).toBe('needs-review');
  });
});
