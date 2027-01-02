import type { LogEntry } from '../../domain/types';
import { blank, hasBlanks } from '../blanks';
import type { Check, Flag } from '../context';
import {
  correspondenceCount,
  fold,
  isAdjournment,
  isCorrespondence,
  isCourtAttendance,
  isOtherAttendance,
  isTravel,
  isVoicemail,
  mixesPreparationAndCourt,
  namedByLao,
  namesCourtNature,
  specificWords,
  taskCount,
} from '../text';
import { h, isService } from './missing';

/** Wording is not judged while it is empty or still has blanks; other flags cover those. */
export const readable = (e: LogEntry) => isService(e) && Boolean(e.current.description.trim()) && !hasBlanks(e.current.description);

/** Asks for the facts a description leaves out, by kind of work. Never supplies them. */
export function detailPrompt(description: string): string {
  const t = fold(description);
  const names = (pattern: RegExp) => pattern.test(t);
  if (names(/\btrial\b/) && names(/\bprep/)) return `: ${blank('the tasks done, for example witness preparation, document brief or opening')}`;
  if (names(/\b(letters?|e-?mail\w*|correspondence|text\w*)\b/)) {
    const party = names(/\bclient\b/) ? '' : `${blank('which counsel or party')}, `;
    return `; ${party}re ${blank('what it dealt with')}`;
  }
  if (names(/\b(call\w*|telephone\w*|phone\w*|tel|tc|t\/c)\b/)) {
    const party = names(/\b(client|counsel)\b/) ? '' : `with ${blank('who was on the call')} `;
    return ` ${party}re ${blank('what was discussed')}; ${blank('result or next step')}`;
  }
  if (names(/\b(meet\w*|met|conference|consult\w*|discuss\w*)\b/)) return ` re ${blank('what was discussed')}; ${blank('result or next step')}`;
  if (names(/\bresearch/)) return ` on ${blank('the legal question')}, for ${blank('the step it supported')}`;
  if (names(/\b(review\w*|read\w*)\b/)) return `: ${blank('which documents, and how many pages')}, for ${blank('the purpose')}`;
  if (names(/\b(draft\w*|prepar\w*|prep|revis\w*|edit\w*)\b/)) return `: ${blank('which document or step')}, dealing with ${blank('the issue')}`;
  return `: ${blank('what was done')}, for ${blank('the purpose')}`;
}

export function isVague(description: string): boolean {
  // Preparation and court in one entry has a flag of its own, which asks for the same detail.
  if (mixesPreparationAndCourt(description)) return false;
  if (isCourtAttendance(description) || isVoicemail(description) || isTravel(description)) return false;
  return namedByLao(description) || specificWords(description).length === 0;
}

const allowance = (e: LogEntry, each: number) => {
  const count = correspondenceCount(e.current.description);
  return { count, hours: (count ?? 1) * each };
};

export const DESCRIPTION_CHECKS: Check[] = [
  {
    id: 'vague',
    rules: ['docket-generic', 'docket-description'],
    run: ({ entries, book }) => {
      const each = book.number('docket-correspondence', 'hoursEach', 0.1);
      return entries
        .filter((e) => readable(e) && isVague(e.current.description))
        .map((e): Flag => {
          const text = e.current.description.trim();
          const named = namedByLao(text);
          const letter = isCorrespondence(text) && (e.current.hours ?? 0) > allowance(e, each).hours + 0.001;
          return {
            entry: e,
            level: 'concern',
            issue: 'Vague description',
            why:
              (named
                ? `LAO’s tips name “${/letter/.test(fold(text)) ? 'letter to counsel' : 'trial prep'}” as an example of a description that is insufficient.`
                : `“${text}” says what kind of work was done, but not what it was about. LAO says dockets must let it see what work was done on the day.`) +
              (letter ? ` LAO also asks for an explanation when a letter takes more than ${h(each)} hours.` : ''),
            suggestion: { text: 'Keep your words and add what they leave out.', edit: { type: 'append', text: detailPrompt(text) } },
            confidence: named ? 'high' : 'medium',
            because: named ? 'The wording matches LAO’s own example.' : 'Every word is a general one. Detail kept elsewhere in your account may answer this.',
          };
        });
    },
  },
  {
    id: 'thin',
    rules: ['docket-description', 'docket-actual-reasonable'],
    run: ({ entries }) =>
      entries.flatMap((e): Flag[] => {
        const hours = e.current.hours ?? 0;
        const text = e.current.description;
        if (!readable(e) || hours < 1 || isVague(text) || mixesPreparationAndCourt(text) || isCourtAttendance(text) || isTravel(text) || isOtherAttendance(text) || /^wait/.test(fold(text))) return [];
        const needed = hours < 2 ? 2 : hours < 3 ? 3 : hours < 5 ? 5 : 7;
        const quantity = /\b\d+\s*(pages?|pp|volumes?|boxes|exhibits|documents|statements|e-?mails|hours of)\b/.test(fold(text)) ? 2 : 0;
        const detail = new Set(specificWords(text)).size + quantity;
        if (detail >= needed) return [];
        const long = hours >= 3;
        return [
          {
            entry: e,
            level: long ? 'concern' : 'suggestion',
            issue: 'Description doesn’t explain the time',
            why: `${h(hours)} hours is recorded with little to show why it took that long. A reader can’t tell what made up the time.`,
            suggestion: {
              text: 'Add what took the time. Only include what happened.',
              edit: { type: 'append', text: `; ${blank('what made up the time, such as volume, issues covered or number of drafts')}` },
            },
            confidence: long ? 'medium' : 'low',
            because: 'This weighs the length of the entry against its wording. The time may be entirely justified.',
          },
        ];
      }),
  },
  {
    id: 'court-nature',
    rules: ['docket-court-nature'],
    run: ({ entries }) =>
      entries
        .filter((e) => readable(e) && isCourtAttendance(e.current.description) && !namesCourtNature(e.current.description))
        .map((e) => ({
          entry: e,
          level: 'concern',
          issue: 'Type of court appearance not stated',
          why: 'LAO treats a court attendance as an adjournment unless the account says otherwise. Some appearances add tariff hours and others don’t.',
          suggestion: {
            text: 'Say what the appearance was and what came of it.',
            edit: { type: 'append', text: ` for ${blank('type of appearance, for example motion or case conference')}; ${blank('outcome')}` },
          },
          confidence: 'high',
          because: 'The entry describes a court attendance and names no type of appearance.',
        })),
  },
  {
    id: 'mixed-court',
    rules: ['docket-prep-separate'],
    run: ({ entries }) =>
      entries
        .filter((e) => readable(e) && mixesPreparationAndCourt(e.current.description))
        .map((e) => ({
          entry: e,
          level: 'concern',
          issue: 'Preparation and court time combined',
          why: 'This entry appears to combine preparation with an attendance. LAO needs them apart to work out the tariff maximum.',
          suggestion: { text: 'Record the preparation and the attendance as two entries, each with its own time.' },
          confidence: 'medium',
          because: 'The wording mentions both, but it may describe one task.',
        })),
  },
  {
    id: 'combined-tasks',
    rules: ['docket-description'],
    run: ({ entries }) =>
      entries
        .filter((e) => readable(e) && (e.current.hours ?? 0) >= 1 && !mixesPreparationAndCourt(e.current.description) && taskCount(e.current.description) >= 3)
        .map((e) => ({
          entry: e,
          level: 'suggestion',
          issue: 'Several tasks under one time',
          why: `${taskCount(e.current.description)} tasks share ${h(e.current.hours!)} hours, so none of them can be assessed by itself.`,
          suggestion: { text: 'Consider an entry for each task with its own time.' },
          confidence: 'low',
          because: 'No LAO rule was found that forbids this for lawyers’ own work. It is about clarity.',
        })),
  },
  {
    id: 'adjournment',
    rules: ['family-adjournments'],
    run: ({ entries }) =>
      entries
        .filter((e) => readable(e) && isAdjournment(e.current.description))
        .map((e) => ({
          entry: e,
          level: 'suggestion',
          issue: 'This appearance adds no tariff hours',
          why: 'Adjournments, matters not reached, attendances to be spoken to, trial audits and assignment court are treated as preparation time inside the tariff maximum.',
          suggestion: { text: 'When you enter the account online, don’t count this as a conference or an extra court day.' },
          confidence: 'medium',
          because: 'The wording matches one of the appearances LAO lists. If the matter was argued, say so.',
        })),
  },
  {
    id: 'correspondence',
    rules: ['docket-correspondence', 'docket-letter-copies'],
    run: ({ entries, book }) => {
      const each = book.number('docket-correspondence', 'hoursEach', 0.1);
      return entries.flatMap((e): Flag[] => {
        const text = e.current.description;
        const hours = e.current.hours ?? 0;
        if (!readable(e) || isVague(text) || !isCorrespondence(text)) return [];
        const { count, hours: expected } = allowance(e, each);
        if (hours <= expected + 0.001) return [];
        // LAO's own examples of letters worth more: a settlement proposal, an access schedule, a disclosure request.
        const explained = /\b(settle\w*|list|listing|offer|proposal|schedule|disclosure|terms|parenting plan|undertakings?|because|respond\w* to|setting out|outlin\w*|detailed)\b/.test(fold(text)) && specificWords(text).length >= 4;
        if (explained && hours <= expected + 0.5) return [];
        const uncounted = count === null;
        return [
          {
            entry: e,
            level: 'concern',
            issue: uncounted ? 'Correspondence not counted' : `More than ${h(each)} hours for correspondence`,
            why: uncounted
              ? `LAO allows ${h(each)} hours for each letter or email. ${h(hours)} hours is recorded, and the entry doesn’t say how many there were.`
              : `LAO allows ${h(each)} hours for each letter or email, which makes ${h(expected)} for ${count === 1 ? 'this one' : `these ${count}`}. ${h(hours)} is recorded without saying why it took longer.`,
            suggestion: {
              text: uncounted ? 'Say how many there were, or why they took longer.' : 'Say why it took longer and how it moved the case forward.',
              edit: {
                type: 'append',
                text: uncounted ? `; ${blank('number of letters or emails sent and received')}` : `; took longer because ${blank('why more time was needed')}, to ${blank('how it advanced the case')}`,
              },
            },
            confidence: 'medium',
            because: 'LAO accepts more time for detailed letters that are explained. Yours may qualify.',
          },
        ];
      });
    },
  },
  {
    id: 'repeated-wording',
    rules: ['docket-generic'],
    run: ({ entries }) => {
      const groups = new Map<string, LogEntry[]>();
      for (const e of entries) {
        if (!readable(e) || (e.current.hours ?? 0) < 0.2) continue;
        const key = fold(e.current.description).replace(/[^a-z0-9 ]/g, '');
        groups.set(key, [...(groups.get(key) ?? []), e]);
      }
      return [...groups.values()]
        .filter((g) => new Set(g.map((e) => e.current.date)).size >= 4)
        .map((g): Flag => ({
          entry: null,
          part: g[0]!.id,
          related: g,
          level: 'suggestion',
          issue: 'Same wording on many days',
          why: `“${g[0]!.current.description}” appears on ${new Set(g.map((e) => e.current.date)).size} days. Identical wording can read as boilerplate, which LAO says is insufficient.`,
          suggestion: { text: 'Say what was different about the work each day.' },
          confidence: 'medium',
          because: 'The wording is identical. The work may not have been.',
        }));
    },
  },
];
