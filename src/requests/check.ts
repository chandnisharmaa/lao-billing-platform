import { round1, formatHours } from '../cases/cases';
import type { RequestAnswers } from '../domain/types';
import { FACTORS, ROUTES } from './factors';
import { sumItems } from './compose';

/** Things to look at before the draft goes anywhere. Advice only; none of it changes the draft. */
export interface RequestNote {
  id: string;
  text: string;
  ruleId?: string;
}

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
/** Descriptors LAO singles out as cursory. */
const CURSORY = /^(very |extremely |highly )?(voluminous|complex|complicated|difficult|bipolar|lengthy|extensive|high conflict|mental health|mentally ill)\.?$/i;

export function reviewAnswers(a: RequestAnswers): RequestNote[] {
  const notes: RequestNote[] = [];
  const add = (id: string, text: string, ruleId?: string) => notes.push({ id, text, ...(ruleId ? { ruleId } : {}) });
  const past = ROUTES[a.route].covers === 'past';

  if (a.route === 'discretion') {
    if (a.authorizationsSought !== 'yes')
      add('authorizations', 'LAO considers discretion only after every available authorization has been requested.', 'auth-obtain-first');
    if (a.remaining.length)
      add('future-work', 'You listed remaining work. Discretion covers work in the account you are submitting, not work ahead. Ask for an added authorization for that part.', 'discretion-timing');
    if (a.area === 'child-protection' && ['Openness application', 'Customary care or ADR'].includes(a.matterType))
      add('no-discretion', 'The Rules say discretion is not available for some of this kind of work. Check the item on your certificate.', 'cyfsa-no-discretion');
    if (!a.factors.length && !a.otherComplexity.trim())
      add('no-circumstances', 'Nothing yet explains the exceptional circumstances, which are the test for an increase.', 'discretion-test');
  }
  if (a.route === 'case-management') {
    if (sumItems(a.completed) > 0 && sumItems(a.completed) >= sumItems(a.remaining))
      add('mostly-done', 'Most of the listed work is already done. LAO may refuse a budget in that case.', 'auth-case-management');
    if (a.area === 'child-protection' && a.matterType === 'Supervision order')
      add('supervision', 'Case management budgets do not cover supervision orders.', 'auth-case-management');
  }

  const { authorizedHours: authorized, hoursUsed: used, hoursRequested: requested } = a;
  if (authorized !== null && used !== null && requested !== null && past) {
    const over = round1(used - authorized);
    if (over <= 0) add('not-over', 'The hours used are within the authorization, so there may be nothing to increase yet.', 'auth-exceeds-hours');
    else if (requested > over + 0.001) add('more-than-over', `You are asking for ${formatHours(requested)} hours, but the overage is ${formatHours(over)}.`);
  }
  const basis = past ? a.completed : a.remaining;
  const listed = sumItems(basis);
  if (requested !== null && basis.some((i) => i.hours !== null) && Math.abs(listed - requested) > 0.05)
    add('sum', `The ${past ? 'completed' : 'remaining'} work adds up to ${formatHours(listed)} hours, and you are asking for ${formatHours(requested)}. Explain the difference or adjust one of them.`);

  for (const factor of a.factors) {
    const detail = factor.detail.trim();
    if (!detail) continue;
    const label = FACTORS.find((f) => f.id === factor.factorId)?.label ?? 'This factor';
    if (CURSORY.test(detail) || words(detail) < 8) add(`thin-${factor.factorId}`, `“${label}” has little detail. LAO says naming a guideline is not sufficient.`, 'discretion-detail');
    else if (factor.factorId === 'disclosure' && !/\d/.test(detail)) add('disclosure-volume', 'The disclosure answer gives no numbers. LAO asks for the volume, such as pages or boxes.', 'discretion-disclosure-detail');
  }
  return notes;
}
