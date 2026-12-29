import type { PracticeArea, RequestRoute } from '../domain/types';

/**
 * Factors from LAO's exceptional circumstances guidelines (Tariff and Billing Handbook, s. 2.9.6,
 * pp. 73–76). The list only helps the lawyer choose. Each choice still needs their own account of
 * how it applied, because LAO says that naming a guideline is not enough.
 */
export interface Factor {
  id: string;
  label: string;
  group: 'complexity' | 'results' | 'other';
  areas: PracticeArea[];
  ask: string;
}

const both: PracticeArea[] = ['family', 'child-protection'];

export const FACTORS: Factor[] = [
  { id: 'special-needs', label: 'Client’s special needs', group: 'complexity', areas: ['family'], ask: 'What the need was, and how it changed the work or the proceeding. Avoid one-word labels.' },
  { id: 'self-employed', label: 'Self-employed payor or imputed income', group: 'complexity', areas: ['family'], ask: 'What had to be established about income, and what that took.' },
  { id: 'abuse', label: 'Allegations of sexual or serious physical abuse', group: 'complexity', areas: both, ask: 'How the allegations affected the work on this file.' },
  { id: 'hague', label: 'Hague Convention matter', group: 'complexity', areas: ['family'], ask: 'The issue raised and the steps it required.' },
  { id: 'special-needs-child-parent', label: 'Special needs of a child or parent', group: 'complexity', areas: ['child-protection'], ask: 'What the need was, and how it changed the work or the proceeding.' },
  { id: 'indigenous', label: 'Indigenous factors or band issues', group: 'complexity', areas: ['child-protection'], ask: 'The issues raised and the steps they required.' },
  { id: 'disclosure', label: 'Disclosure', group: 'other', areas: both, ask: 'Volume (pages or boxes), what kind of material, what made it hard to review, and why it mattered to the case. LAO asks you to avoid words like “voluminous.”' },
  { id: 'expert', label: 'Expert or forensic evidence', group: 'other', areas: both, ask: 'What the evidence was and the work it called for.' },
  { id: 'multiple-parties', label: 'Multiple children, parents or parties', group: 'other', areas: both, ask: 'Who was involved and how that added to the work.' },
  { id: 'well-funded', label: 'Well-funded litigant, or one who delayed the case', group: 'other', areas: both, ask: 'What the other side did and the work it caused. In child protection cases this does not include the Society.' },
  { id: 'fewer-appearances', label: 'Settlement that reduced appearances', group: 'other', areas: both, ask: 'What was settled, and how your work brought it about.' },
  { id: 'result-parenting', label: 'Change in interim decision-making or parenting order', group: 'results', areas: ['family'], ask: 'What was ordered, and how your work led to it.' },
  { id: 'result-relocation', label: 'Contested relocation affecting where a child lives', group: 'results', areas: ['family'], ask: 'What was decided, and how your work led to it.' },
  { id: 'result-no-contact', label: 'Contested order for no parenting time or no contact', group: 'results', areas: ['family'], ask: 'What was ordered, and how your work led to it.' },
  { id: 'result-support', label: 'Interim support result LAO’s guidelines describe', group: 'results', areas: ['family'], ask: 'The support ordered, for example retroactive to the application, and how your work led to it.' },
  { id: 'result-no-protection', label: 'Child not found in need of protection', group: 'results', areas: ['child-protection'], ask: 'What was decided, and how your work led to it.' },
  { id: 'result-summary-judgment', label: 'Summary judgment motion defended', group: 'results', areas: ['child-protection'], ask: 'What was decided, and how your work led to it.' },
  { id: 'result-lesser-order', label: 'Lesser protection order on status review', group: 'results', areas: ['child-protection'], ask: 'What was ordered, and how your work led to it.' },
];

export const GROUP_LABEL = { complexity: 'Complexity', other: 'Other circumstances', results: 'Results' } as const;

export interface RouteInfo {
  label: string;
  use: string;
  ruleIds: string[];
  /** Whether the hours are for work already done or work still ahead. */
  covers: 'past' | 'future';
}

export const ROUTES: Record<RequestRoute, RouteInfo> = {
  authorization: {
    label: 'Added authorization on the certificate',
    use: 'For work still ahead. Ask the Director-General to add a contested issue, a conference, a complex motion or trial. LAO expects these before it considers discretion, and wants an opinion letter with the request.',
    ruleIds: ['auth-obtain-first', 'auth-opinion-letter', 'auth-inadequate-tariff'],
    covers: 'future',
  },
  discretion: {
    label: 'Discretionary increase on an account',
    use: 'For work already done that went over the maximum. It goes in with the account it relates to, on LAO’s Request for Discretion form, or within 60 days after the account is settled.',
    ruleIds: ['discretion-test', 'discretion-contents', 'discretion-timing', 'deadline-retroactive-discretion'],
    covers: 'past',
  },
  'case-management': {
    label: 'Mid-level case management budget',
    use: 'For an exceptionally complex case likely to pass the dollar thresholds. Apply early: LAO may refuse if most of the work is done, and does not set budgets retroactively.',
    ruleIds: ['auth-case-management', 'auth-case-management-contents'],
    covers: 'future',
  },
};
