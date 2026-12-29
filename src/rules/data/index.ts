import type { Rule } from '../types';
import { DISBURSEMENT_RULES } from './disbursements';
import { DOCKET_RULES } from './dockets';
import { PROCESS_RULES } from './process';
import { TARIFF_RULES } from './tariff';

export const BUILT_IN_RULES: Rule[] = [...DOCKET_RULES, ...TARIFF_RULES, ...PROCESS_RULES, ...DISBURSEMENT_RULES];
