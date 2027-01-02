import type { Confidence, FindingLevel } from '../analysis/types';
import { LAO } from '../rules/links';

export interface PreviewEntry {
  id: string;
  date: string;
  description: string;
  hours: string;
  flag: {
    level: FindingLevel;
    short: string;
    why: string;
    suggestion: string;
    reference: string;
    href: string;
    confidence: Confidence;
  };
}

/**
 * The marketing preview. tests/unit/preview.test.ts runs these same entries through the real
 * analysis and fails if the page ever shows a flag the product would not raise.
 */
export const previewLog: PreviewEntry[] = [
  {
    id: 'p2',
    date: '2026-03-09',
    description: 'Letter to counsel',
    hours: '0.4',
    flag: {
      level: 'concern',
      short: 'Vague description',
      why: 'LAO uses “letter to counsel” as an example of an entry that’s too vague. It also wants a reason when a letter takes more than six minutes.',
      suggestion:
        'Letter to counsel; [fill in: which counsel or party], re [fill in: what it dealt with]',
      reference: 'Billing tips for family lawyers, “When you submit a bill”',
      href: LAO.familyTips,
      confidence: 'high',
    },
  },
  {
    id: 'p3',
    date: '2026-03-11',
    description: 'Draft responding affidavit on parenting time motion',
    hours: '1.8',
    flag: {
      level: 'conflict',
      short: 'Times missing',
      why: 'Anything that takes half an hour or longer needs a start and end time.',
      suggestion: 'Add the start and end time from your own records. Tenths won’t guess them for you.',
      reference: 'Legal Aid Services Rules, s. 63(1)(a)(iii)',
      href: LAO.rules,
      confidence: 'high',
    },
  },
  {
    id: 'p4',
    date: '2026-03-12',
    description: 'Voicemail left for client',
    hours: '0.1',
    flag: {
      level: 'conflict',
      short: 'Voicemail',
      why: 'LAO tells family lawyers not to bill for voicemail messages, sent or received.',
      suggestion: 'Leave it off the bill. If someone did answer, say so and keep it.',
      reference: 'Billing tips for family lawyers, “Do not bill for”',
      href: LAO.familyTips,
      confidence: 'high',
    },
  },
];
