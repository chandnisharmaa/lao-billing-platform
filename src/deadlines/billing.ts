import type { ISODate } from '../domain/types';
import { addMonths } from './dates';

/**
 * Billing deadlines under section 64(4) of the Legal Aid Services Rules: an account for each
 * 12-month period of the certificate is due no later than six months after the matching
 * anniversary of the certificate's date of issue. Three periods fit the standard three-year
 * certificate; an extension approved by LAO adds more.
 */
export interface BillingPeriod {
  number: number;
  from: ISODate;
  anniversary: ISODate;
  deadline: ISODate;
}

export function billingPeriods(issueDate: ISODate, terminationDate?: ISODate | null, monthsAfter = 6): BillingPeriod[] {
  const end = terminationDate ?? addMonths(issueDate, 36);
  const periods: BillingPeriod[] = [];
  for (let n = 1; n <= 20; n += 1) {
    const from = addMonths(issueDate, 12 * (n - 1));
    if (from >= end) break;
    const anniversary = addMonths(issueDate, 12 * n);
    periods.push({ number: n, from, anniversary, deadline: addMonths(anniversary, monthsAfter) });
  }
  return periods;
}

export function terminationDate(issueDate: ISODate): ISODate {
  return addMonths(issueDate, 36);
}

/** The billing period a service date falls in, or null when it is before the date of issue. */
export function periodFor(issueDate: ISODate, serviceDate: ISODate, termination?: ISODate | null): BillingPeriod | null {
  return (
    billingPeriods(issueDate, termination).find((p) => serviceDate >= p.from && serviceDate < p.anniversary) ?? null
  );
}
