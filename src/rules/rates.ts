/**
 * LAO's lowest lawyer rate, used to show what a stretch of time is worth in dollars. It comes
 * from the hourly rates rule, and a test fails if the two ever differ.
 */
export const TIER_ONE = { rate: 126.35, since: 'April 1, 2025' } as const;

/** Dollar value of a number of tenths of an hour. Whole cents and tenths keep the rounding exact. */
export function worth(hours: number): string {
  const tenthsOfCents = Math.round(TIER_ONE.rate * 100) * Math.round(hours * 10);
  const cents = Math.floor((tenthsOfCents + 5) / 10);
  return `$${(cents / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "0.4" means little to most people. "24 minutes" means the same thing to everyone. */
export function inMinutes(hours: number): string {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const minutes = `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  if (!h) return minutes;
  return `${h} ${h === 1 ? 'hour' : 'hours'}${m ? ` ${minutes}` : ''}`;
}
