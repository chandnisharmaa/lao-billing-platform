import type { LogEntry } from '../../domain/types';
import type { Check, Flag } from '../context';
import { fold } from '../text';

const isCost = (e: LogEntry) => e.current.kind === 'disbursement' && Boolean(e.current.description.trim());
const money = (n: number) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });

/** Limits from Appendix B of the Disbursements Handbook. A test keeps these in step with the rules table. */
export const COST_LIMITS: { label: string; row: string; pattern: RegExp; limit: number }[] = [
  { label: 'photocopying', row: 'Photocopying, in office', pattern: /photocop|\bcopies\b|\bcopying\b/, limit: 100 },
  { label: 'faxes', row: 'Fax', pattern: /\bfax/, limit: 50 },
  { label: 'courier', row: 'Courier', pattern: /courier|purolator|fedex/, limit: 200 },
  { label: 'postage', row: 'Postage', pattern: /postage|registered mail/, limit: 25 },
  { label: 'process servers', row: 'Process server', pattern: /process serv|serving documents|service of (documents|application|motion)/, limit: 500 },
  { label: 'telephone', row: 'Telephone', pattern: /telephone|long.distance/, limit: 100 },
  { label: 'CAS records', row: 'CAS records and disclosure', pattern: /\bcas\b|children'?s aid|society (records|disclosure)/, limit: 300 },
  { label: 'hospital records', row: 'Hospital records', pattern: /hospital (records|chart)/, limit: 150 },
  { label: 'the pension appraisal', row: 'Client’s pension appraisal', pattern: /pension (valuation|appraisal)/, limit: 600 },
];

function cost(id: string, rules: string[], pattern: RegExp, flag: (e: LogEntry) => Omit<Flag, 'entry'>, scope: (e: LogEntry) => boolean = isCost): Check {
  return {
    id,
    rules,
    run: ({ entries }) => entries.filter((e) => scope(e) && pattern.test(fold(e.current.description))).map((e) => ({ entry: e, ...flag(e) })),
  };
}

export const DISBURSEMENT_CHECKS: Check[] = [
  cost('parking', ['travel-parking-tolls'], /\bparking\b|\b407\b|\btolls?\b/, (e) => {
    const terminal = /\b(airport|station|terminal)\b/.test(fold(e.current.description));
    return {
      level: terminal ? 'concern' : 'conflict',
      issue: 'Parking or tolls',
      why: 'LAO does not reimburse parking or Highway 407 tolls.',
      suggestion: terminal
        ? { text: 'Parking at a station or airport may count only when comparing travel costs. Check with LAO.' }
        : { text: 'Leave this out of the reviewed log.', edit: { type: 'exclude' } },
      confidence: terminal ? 'medium' : 'high',
      because: terminal ? 'The Handbook mentions station and airport parking separately.' : 'The item is one the Handbook says is not reimbursed.',
    };
  }),
  cost('research-cost', ['disb-research'], /westlaw|lexis|quicklaw|research (software|subscription|service|database)|canlii/, () => ({
    level: 'conflict',
    issue: 'Research subscription',
    why: 'Computer research services, software and subscriptions are overhead and are not payable.',
    suggestion: { text: 'Leave this out of the reviewed log.', edit: { type: 'exclude' } },
    confidence: 'high',
    because: 'The item is one the Handbook says is not payable.',
  })),
  cost('court-fee', ['disb-court-fees'], /\b(court|filing|issuing|motion|application|trial) fees?\b|\bfee (to|for) (file|issue|filing|issuing)\b/, () => ({
    level: 'concern',
    issue: 'Court filing fee',
    why: 'LAO stopped covering family court fees that can be waived. A fee waiver is not retroactive. Filing fees for family appeals are still allowed.',
    suggestion: { text: 'Leave it out unless it was for an appeal or was not covered by the waiver. If it was, say so.' },
    confidence: 'medium',
    because: 'The entry doesn’t say which fee this was.',
  })),
  cost('drug-test', ['disb-drug-testing'], /\b(urine|urinalysis|hair (follicle|strand)|drug (test|screen)\w*)\b/, (e) => {
    const urine = /\burin/.test(fold(e.current.description));
    return {
      level: urine ? 'conflict' : 'concern',
      issue: urine ? 'Urine testing' : 'Drug testing needs authorization',
      why: urine ? 'LAO does not pay for urine testing.' : 'Hair follicle testing always needs authorization in advance in family matters.',
      suggestion: urine ? { text: 'Leave this out of the reviewed log.', edit: { type: 'exclude' } } : { text: 'Confirm the authorization is on the certificate.' },
      confidence: urine ? 'high' : 'medium',
      because: urine ? 'The Handbook says this is not paid.' : 'Whether it was authorized isn’t recorded here.',
    };
  }),
  cost('needs-authorization', ['disb-prior-authorization'], /\b(investigat\w+|skip trac\w+|paternity|dna|surveillance|polygraph|expert|assessor|parenting capacity)\b/, () => ({
    level: 'concern',
    issue: 'Needs authorization in advance',
    why: 'This kind of disbursement generally needs authorization before the cost is incurred. LAO may decline to pay without it.',
    suggestion: { text: 'Confirm the authorization is on the certificate. If not, ask about retroactive approval.' },
    confidence: 'medium',
    because: 'Whether it was authorized isn’t recorded here.',
  })),
  cost('hst', ['disb-hst'], /\b(hst|incl\w* tax|tax incl\w*)\b/, () => ({
    level: 'concern',
    issue: 'HST may be included',
    why: 'Legal Aid Online adds HST to disbursements, so amounts are entered without it.',
    suggestion: { text: 'Enter the amount before HST.' },
    confidence: 'medium',
    because: 'The entry mentions tax, but doesn’t show whether the amount includes it.',
  })),
  {
    id: 'cost-limit',
    rules: ['disb-regular-limits'],
    run: ({ entries }) =>
      COST_LIMITS.flatMap(({ label, pattern, limit }): Flag[] => {
        const matching = entries.filter((e) => isCost(e) && pattern.test(fold(e.current.description)));
        const total = matching.reduce((n, e) => n + (e.current.amount ?? 0), 0);
        if (total <= limit) return [];
        return [
          {
            entry: null,
            part: label.replace(/\W+/g, '-'),
            related: matching,
            level: 'concern',
            issue: `Over the usual limit for ${label}`,
            why: `${money(total)} is recorded for ${label}. Up to ${money(limit)} can be billed on a certificate without authorization.`,
            suggestion: { text: 'Confirm you have authorization for the amount above the limit.' },
            confidence: 'medium',
            because: 'The limit covers the whole certificate. Whether more was authorized isn’t recorded here.',
          },
        ];
      }),
  },
  {
    id: 'large-invoice',
    rules: ['disb-invoices'],
    run: ({ entries }) =>
      entries
        .filter((e) => isCost(e) && (e.current.amount ?? 0) > 1000)
        .map((e) => ({
          entry: e,
          level: 'suggestion',
          issue: 'Attach the invoice',
          why: 'LAO requires an invoice for every disbursement over $1,000.',
          suggestion: { text: 'Attach the invoice when you submit the account.' },
          confidence: 'high',
          because: 'The amount is over $1,000. The invoice may already be with your account.',
        })),
  },
];
