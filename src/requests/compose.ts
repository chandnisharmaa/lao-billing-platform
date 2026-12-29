import { blank, findBlanks } from '../analysis/blanks';
import { formatHours, round1 } from '../cases/cases';
import { PRACTICE_AREA_LABEL, type DraftSection, type RequestAnswers, type WorkItem } from '../domain/types';
import { FACTORS, ROUTES } from './factors';

/**
 * Builds a draft from the lawyer's answers. It arranges their words, adds arithmetic on their
 * numbers, and writes a blank wherever an answer is missing. It never argues, characterises or
 * supplies a fact of its own; tests/unit/requests.test.ts holds it to that.
 */

export type ComposedSection = Pick<DraftSection, 'id' | 'heading' | 'body'>;

/** The lawyer's own text, closed with a period if it has no ending. */
function own(text: string): string {
  const t = text.trim();
  return !t || /[.!?:”"\])]$/.test(t) ? t : `${t}.`;
}

const or = (text: string, prompt: string) => own(text) || blank(prompt);
const hours = (n: number) => `${formatHours(n)} ${n === 1 ? 'hour' : 'hours'}`;

function itemLines(items: WorkItem[], reasonPrompt: string): string[] {
  return items.map((item) => {
    const task = item.task.trim().replace(/[.;:]$/, '') || blank('the task');
    const time = item.hours === null ? blank('hours') : hours(item.hours);
    return `${task}: ${time}. ${or(item.reason, reasonPrompt)}`;
  });
}

export const sumItems = (items: WorkItem[]) => round1(items.reduce((n, i) => n + (i.hours ?? 0), 0));

const SUBJECT = {
  authorization: 'added authorization on the certificate',
  discretion: 'a discretionary increase under section 70 of the Legal Aid Services Rules',
  'case-management': 'a mid-level case management budget under section 62 of the Legal Aid Services Rules',
} as const;

export function composeDraft(a: RequestAnswers): ComposedSection[] {
  const sections: ComposedSection[] = [];
  const add = (id: string, heading: string, ...paragraphs: (string | false)[]) =>
    sections.push({ id, heading, body: paragraphs.filter(Boolean).join('\n\n') });
  const past = ROUTES[a.route].covers === 'past';

  add(
    'request',
    'Request',
    `This is a request for ${a.hoursRequested === null ? blank('number of additional hours') : `${formatHours(a.hoursRequested)} additional ${a.hoursRequested === 1 ? 'hour' : 'hours'}`} by way of ${SUBJECT[a.route]}.`,
    `Certificate: ${a.certificateNumber.trim() || blank('certificate number')}\nMatter: ${a.matterType || blank('matter type')} (${PRACTICE_AREA_LABEL[a.area]})`,
  );

  add('case', 'The case and the issues', or(a.narrative, 'a brief description of the case'), `Issues: ${or(a.issues, 'the issues in dispute')}`);

  const { authorizedHours: authorized, hoursUsed: used } = a;
  const over = authorized !== null && used !== null ? round1(used - authorized) : null;
  add(
    'insufficient',
    'Why the authorized hours were not enough',
    [
      `The certificate authorizes ${authorized === null ? blank('authorized hours') : hours(authorized)}.`,
      `${used === null ? blank('hours used') : hours(used)} ${used === 1 ? 'has' : 'have'} been used.`,
      over === null ? '' : over > 0 ? `That is ${hours(over)} more than the authorization.` : over < 0 ? `That leaves ${hours(-over)} of the authorization.` : 'That is the full authorization.',
    ]
      .filter(Boolean)
      .join(' '),
    a.route === 'discretion' &&
      (a.authorizationsSought === 'yes'
        ? 'All available authorizations on the certificate have been requested.'
        : blank('which available authorizations were requested, and LAO’s answer')),
    or(a.whyInsufficient, 'why the allocation did not cover the work required'),
  );

  const factors = a.factors.map((f) => ({ label: FACTORS.find((x) => x.id === f.factorId)?.label ?? 'Circumstance', detail: f.detail }));
  const workload = [
    ...factors.map((f) => `${f.label}. ${or(f.detail, 'how this applied on this file and the work it caused')}`),
    ...(a.otherComplexity.trim() ? [`Other complexity. ${own(a.otherComplexity)}`] : []),
  ];
  add(
    'workload',
    'What increased the workload',
    ...(workload.length ? workload : [blank('what made this case more complex, with specifics')]),
    a.unforeseen.trim() ? `Developments that could not be foreseen. ${own(a.unforeseen)}` : `Developments that could not be foreseen. ${blank('what happened, when, and the work it caused, or delete this paragraph if there were none')}`,
  );

  add(
    'completed',
    'Work that needed more time',
    ...(a.completed.length ? itemLines(a.completed, 'why this took the time it did') : [blank('the work done, with hours for each task and why it was needed')]),
    a.completed.length > 1 && `Total listed: ${hours(sumItems(a.completed))}.`,
  );

  if (a.route === 'discretion' || a.courtAttendances.trim())
    add('court', 'Court attendances', a.courtAttendances.trim() || blank('the purpose and outcome of each court attendance, or say there were none'));
  if (a.route === 'discretion' || a.progress.trim()) add('progress', 'Progress resulting from this work', or(a.progress, 'how the work moved the case forward'));

  // Discretion is for work already done, so a section on remaining work appears only if the lawyer wrote one.
  if (!past || a.remaining.length || a.whyNecessary.trim())
    add(
      'remaining',
      'Remaining work and why it is necessary',
      ...(a.remaining.length ? itemLines(a.remaining, 'why this step is needed') : [blank('the steps still to be done, with estimated hours')]),
      a.remaining.length > 1 && `Total estimated: ${hours(sumItems(a.remaining))}.`,
      or(a.whyNecessary, 'why this work is necessary to the case'),
    );

  const basis = past ? a.completed : a.remaining;
  const listed = sumItems(basis);
  add(
    'justification',
    'Why these hours are justified',
    a.hoursRequested !== null && basis.some((i) => i.hours !== null)
      ? `The request is for ${hours(a.hoursRequested)}. The ${past ? 'work listed above comes' : 'remaining work listed above is estimated'} to ${hours(listed)}.`
      : false,
    or(a.clientOfModestMeans, 'why a reasonable private client of modest means, properly informed, would pay for this work'),
  );
  return sections;
}

export function answersFingerprint(answers: RequestAnswers): string {
  return JSON.stringify(answers);
}

export function draftText(sections: Pick<DraftSection, 'heading' | 'body'>[]): string {
  return sections.map((s) => `${s.heading}\n\n${s.body}`).join('\n\n\n');
}

export function countBlanks(sections: Pick<DraftSection, 'body'>[]): number {
  return sections.reduce((n, s) => n + findBlanks(s.body).length, 0);
}
