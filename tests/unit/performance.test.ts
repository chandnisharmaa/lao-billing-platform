import { expect, it } from 'vitest';
import { reviewLog } from '../../src/analysis/analyse';
import { around, makeCase, makeLog } from '../helpers';

it('reviews a very large log quickly enough to run on every edit', () => {
  const work = ['Review disclosure brief', 'Letter to counsel', 'Draft affidavit on parenting time', 'Attend court', 'Organize bank statements', 'Email to client'];
  const log = makeLog(
    Array.from({ length: 2000 }, (_, i) => ({
      date: `2026-${String((i % 11) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`,
      description: `${work[i % work.length]} ${i % 7 ? `item ${i}` : ''}`,
      timekeeper: i % 4 ? 'AB' : 'JS clerk',
      hours: ((i % 15) + 1) / 10,
    })),
  );
  const others = log.entries.slice(0, 1000).map((e) => ({ logName: 'Earlier', date: '2025-01-01', hours: 1, description: e.current.description }));
  const start = performance.now();
  const review = reviewLog(log, around({ caseRecord: makeCase({ authorizedHours: 40 }), others }));
  expect(review.items.length).toBeGreaterThan(500);
  expect(performance.now() - start).toBeLessThan(2500);
});
