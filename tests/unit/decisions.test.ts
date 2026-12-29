import { describe, expect, it } from 'vitest';
import * as D from '../../src/analysis/decisions';
import { reviewLog } from '../../src/analysis/analyse';
import { around, makeLog } from '../helpers';

const review = (log: ReturnType<typeof makeLog>) => reviewLog(log, around());
const item = (log: ReturnType<typeof makeLog>, checkId: string) => review(log).items.find((i) => i.finding.checkId === checkId)!;

describe('reviewing a log', () => {
  const start = () => makeLog([{ description: 'Letter to counsel', hours: 0.1 }, { description: 'Review pension valuation', hours: 0.25 }]);

  it('accepting adds blanks, which stay open until they are filled in', () => {
    let log = start();
    log = D.applySuggestion(log, item(log, 'vague').finding);
    expect(log.entries[0]!.current.description).toBe('Letter to counsel; [fill in: which counsel or party], re [fill in: what it dealt with]');
    expect(item(log, 'vague').state).toBe('resolved');
    expect(item(log, 'blanks')).toMatchObject({ state: 'open', finding: { level: 'conflict' } });
    log = D.editEntry(log, 'e1', { description: 'Letter to counsel; A. Singh, re missed access visits' });
    expect(review(log).items.filter((i) => i.finding.entryId === 'e1' && i.state === 'open')).toEqual([]);
  });

  it('never changes the original, whatever is done', () => {
    let log = start();
    const before = JSON.stringify(log.entries.map((e) => e.original));
    for (const { finding } of review(log).items) log = D.applySuggestion(log, finding);
    log = D.editEntry(log, 'e2', { hours: 0.3, description: 'Changed' });
    log = D.setExcluded(log, 'e1', true);
    expect(JSON.stringify(log.entries.map((e) => e.original))).toBe(before);
    expect(() => ((log.entries[0]!.original as { hours: number }).hours = 9)).toThrow();
    log = D.restoreEntry(log, 'e2');
    expect(log.entries[1]!.current).toEqual(log.entries[1]!.original);
  });

  it('rejecting or overriding closes a flag and leaves the entry as it was', () => {
    let log = start();
    log = D.decline(log, item(log, 'vague').finding);
    log = D.override(log, item(log, 'tenths').finding, 'Agreed with LAO on June 3');
    expect(review(log).open.total).toBe(0);
    expect(item(log, 'tenths')).toMatchObject({ state: 'overridden', decision: { note: 'Agreed with LAO on June 3' } });
    expect(log.entries[0]!.current).toEqual(log.entries[0]!.original);
    log = D.reopen(log, item(log, 'vague').finding);
    expect(item(log, 'vague').state).toBe('open');
  });

  it('reopens an overridden flag when the facts behind it change', () => {
    let log = start();
    log = D.override(log, item(log, 'tenths').finding, 'Fine');
    log = D.editEntry(log, 'e2', { hours: 0.35 });
    expect(item(log, 'tenths').state).toBe('open');
  });

  it('records each step and moves the log through its statuses', () => {
    let log = start();
    expect(log.status).toBe('awaiting');
    log = D.setEntryNote(log, 'e1', 'Check the letter');
    expect(log.status).toBe('in-review');
    log = D.completeReview(log, 2);
    expect(log).toMatchObject({ status: 'reviewed' });
    expect(log.history.map((h) => h.text)).toEqual(['Entry 1: note saved', 'Review marked complete with 2 open flags']);
  });

  it('sorts only the exported copy', () => {
    let log = makeLog([
      { date: '2026-10-09', description: 'B', hours: 0.1 },
      { date: '2026-10-02', description: 'A', hours: 0.1 },
      { date: null, description: 'C', hours: 0.1 },
    ]);
    log = D.applySuggestion(log, item(log, 'order').finding);
    expect(D.finalEntries(log).map((e) => e.current.description)).toEqual(['A', 'B', 'C']);
    expect(log.entries.map((e) => e.original.description)).toEqual(['B', 'A', 'C']);
    expect(item(log, 'order').state).toBe('resolved');
  });
});
