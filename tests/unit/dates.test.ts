import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, describeDistance, formatDate, parseISO, today } from '../../src/deadlines/dates';
import { billingPeriods, periodFor, terminationDate } from '../../src/deadlines/billing';

describe('calendar arithmetic', () => {
  it('adds months and clamps to the end of shorter months', () => {
    expect(addMonths('2024-08-31', 6)).toBe('2025-02-28');
    expect(addMonths('2023-08-31', 6)).toBe('2024-02-29');
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(addMonths('2025-11-15', 2)).toBe('2026-01-15');
  });

  it('adds days across year ends and daylight saving changes', () => {
    expect(addDays('2026-12-29', 60)).toBe('2027-02-27');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
  });

  it('rejects dates that do not exist', () => {
    expect(parseISO('2024-06-31')).toBeNull();
    expect(parseISO('2025-02-29')).toBeNull();
    expect(parseISO('2024-02-29')).not.toBeNull();
  });

  it('formats for reading and uses the local day', () => {
    expect(formatDate('2026-08-05')).toBe('August 5, 2026');
    expect(today(new Date(2026, 11, 29, 23, 30))).toBe('2026-12-29');
    expect(describeDistance(-3)).toBe('3 days overdue');
    expect(describeDistance(12)).toBe('In 12 days');
  });
});

describe('billing periods', () => {
  it("reproduces LAO's own worked example", () => {
    // Billing tips for family lawyers: a certificate issued Feb. 5, 2013 has deadlines of
    // Aug. 5, 2014, Aug. 5, 2015 and Aug. 5, 2016.
    expect(billingPeriods('2013-02-05').map((p) => p.deadline)).toEqual(['2014-08-05', '2015-08-05', '2016-08-05']);
    expect(terminationDate('2013-02-05')).toBe('2016-02-05');
  });

  it('adds periods only when a termination date was extended', () => {
    expect(billingPeriods('2023-05-10', '2027-05-10')).toHaveLength(4);
    expect(billingPeriods('2023-05-10', '2026-09-01')).toHaveLength(4);
    expect(billingPeriods('2023-05-10')).toHaveLength(3);
  });

  it('places a service date in its period, with the anniversary starting the next one', () => {
    expect(periodFor('2025-02-05', '2026-02-04')?.number).toBe(1);
    expect(periodFor('2025-02-05', '2026-02-05')?.number).toBe(2);
    expect(periodFor('2025-02-05', '2025-02-04')).toBeNull();
  });
});
