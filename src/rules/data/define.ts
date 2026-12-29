import type { Rule } from '../types';

/** The date the built-in rules were read against the official sources. */
export const VERIFIED_ON = '2026-12-29';

type Input = Omit<Rule, 'origin' | 'status' | 'lastVerified' | 'areas' | 'appliesTo'> & Partial<Pick<Rule, 'status' | 'areas' | 'appliesTo'>>;

export function rule(input: Input): Rule {
  return {
    status: 'verified',
    areas: ['all'],
    appliesTo: 'All certificates billed by the hour',
    ...input,
    lastVerified: VERIFIED_ON,
    origin: 'built-in',
  };
}
