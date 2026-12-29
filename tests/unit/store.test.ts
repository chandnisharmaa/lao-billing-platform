import { afterEach, describe, expect, it } from 'vitest';
import { attentionFor, blankCase, hoursRemaining, linksFor, validateCase } from '../../src/cases/cases';
import { Store, newId } from '../../src/persistence/store';

const open: Store[] = [];
async function fresh(name = `t-${newId()}`) {
  const s = new Store(name);
  open.push(s);
  await s.load();
  return s;
}
afterEach(() => open.splice(0).forEach((s) => s.close()));

describe('local persistence', () => {
  it('keeps records after the page is closed and reopened', async () => {
    const name = `t-${newId()}`;
    const first = await fresh(name);
    await first.put('cases', { ...blankCase('c1'), reference: 'F-1' });
    await first.saveSettings({ ...first.getState().settings, ruleRecheckMonths: 3 });
    first.close();
    const second = await fresh(name);
    expect(second.getState().cases.map((c) => c.reference)).toEqual(['F-1']);
    expect(second.getState().settings.ruleRecheckMonths).toBe(3);
  });

  it('applies quick successive edits in order', async () => {
    const name = `t-${newId()}`;
    const s = await fresh(name);
    const base = { ...blankCase('c1'), reference: 'F-1' };
    void s.put('cases', base);
    for (let i = 1; i <= 20; i += 1) void s.update('cases', 'c1', (c) => ({ ...c, notes: `edit ${i}` }));
    await s.settled();
    s.close();
    expect((await fresh(name)).getState().cases[0]!.notes).toBe('edit 20');
  });

  it('removes records and stored files together, then everything', async () => {
    const s = await fresh();
    const bytes = new TextEncoder().encode('original').buffer as ArrayBuffer;
    await s.putMany({ cases: [{ ...blankCase('c1'), reference: 'A' }] }, [{ id: 'l1', name: 'a.csv', type: 'text/csv', bytes }]);
    expect(await s.getFile('l1')).toBeDefined();
    await s.remove({ cases: ['c1'], files: ['l1'] });
    expect(await s.getFile('l1')).toBeUndefined();
    await s.put('cases', { ...blankCase('c2'), reference: 'B' });
    await s.deleteEverything();
    expect(s.getState().cases).toHaveLength(0);
  });

  it('reports a refused write instead of hiding it', async () => {
    const s = await fresh();
    // A function cannot be stored, which makes IndexedDB reject the write.
    await s.put('cases', { ...blankCase('c1'), reference: 'A', notes: (() => 1) as unknown as string });
    expect(s.getState().saveError).toMatch(/refused|not saved/);
  });
});

describe('cases', () => {
  const base = { ...blankCase('c1'), reference: 'F-1', matterType: 'Child support', issueDate: '2025-02-05' };

  it('validates references, hours and date order', () => {
    expect(validateCase({ ...base, reference: ' ' }, [])).toHaveProperty('reference');
    expect(validateCase(base, [{ ...base, id: 'other', reference: 'f-1' }])).toHaveProperty('reference');
    expect(validateCase({ ...base, hoursUsed: -1 }, [])).toHaveProperty('hoursUsed');
    expect(validateCase({ ...base, extendedTerminationDate: '2027-01-01' }, [])).toHaveProperty('extendedTerminationDate');
    expect(validateCase({ ...base, extendedTerminationDate: '2028-08-05' }, [])).toEqual({});
  });

  it('lists what needs attention, most pressing first', () => {
    const record = { ...base, authorizedHours: 21, hoursUsed: 23.4 };
    const links = linksFor('c1', {
      logs: [],
      requests: [],
      deadlines: [
        {
          id: 'd1', caseId: 'c1', title: 'First billing deadline', date: '2026-08-05', origin: 'manual', basis: '',
          confirmed: true, completedAt: null, reminderDays: [], notes: '', isDemo: false, createdAt: '',
        },
      ],
    });
    expect(hoursRemaining(record)).toBe(-2.4);
    expect(attentionFor(record, links, '2026-08-06').map((a) => a.severity)).toEqual(['overdue', 'hours']);
    expect(attentionFor({ ...record, status: 'closed' }, links, '2026-08-06')).toEqual([]);
  });
});
