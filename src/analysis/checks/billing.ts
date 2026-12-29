import type { LogEntry } from '../../domain/types';
import { blank } from '../blanks';
import type { Check, Flag } from '../context';
import {
  NAMED_ADMIN,
  SIMILAR_ADMIN,
  actions,
  fold,
  isTravel,
  isVoicemail,
  mentionsAttendance,
  specificWords,
  taskCount,
  timekeeperRole,
  voicemailWithOtherWork,
} from '../text';
import { readable } from './descriptions';
import { h, isService } from './missing';

const ACCOUNT_WORK =
  /\b(prepar\w*|draft\w*|finali[sz]\w*|submit\w*|complet\w*|render\w*|review\w*)\b[^.;,]{0,40}\b((legal aid|lao|interim|final|my|our|supplementary) (accounts?|billings?|bill|invoices?)|accounts? (to|for) (lao|legal aid)|dockets? (to|for) (lao|legal aid)|billing)\b|^(legal aid|lao) (billings?|accounts?)\b|^billing\b/;
const SERVICE_FORM = /\b(affidavits? of service|confirmation (of motion|of conference|form)|form 14c|form 17f)\b/;
const DELEGATION = /\b(instruct\w*|direct(ed|ing|ions? to)|delegat\w*|brief(ed|ing)?|train(ed|ing)?)\b[^.;]{0,30}\b(clerk|student|assistant|staff|paralegal)\b/;
const RECEIVES = /\b(instructions?|directions?|assignment)\b[^.;]{0,20}\b(from|by)\b|\breceiv\w*\b[^.;]{0,20}\binstructions?\b/;

/** One kind of work and nothing else, so a rule about that work covers the whole entry. */
const single = (text: string) => taskCount(text) <= 1 && !/;/.test(text);

export const BILLING_CHECKS: Check[] = [
  {
    id: 'voicemail',
    rules: ['docket-voicemail'],
    run: ({ entries }) =>
      entries
        .filter((e) => readable(e) && isVoicemail(e.current.description))
        .map((e): Flag => {
          const mixed = voicemailWithOtherWork(e.current.description);
          return {
            entry: e,
            level: mixed ? 'concern' : 'conflict',
            issue: mixed ? 'Voicemail mixed with other work' : 'Voicemail or unanswered call',
            why: 'LAO’s billing tips tell family lawyers not to bill for voicemail messages, sent or received, or for unanswered calls.',
            suggestion: mixed
              ? { text: 'Take the voicemail time out, and describe the other work by itself.' }
              : { text: 'Leave this entry out of the reviewed log. If someone did answer, say so and override the flag.', edit: { type: 'exclude' } },
            confidence: mixed ? 'medium' : 'high',
            because: mixed ? 'The entry also describes work that may be billable.' : 'The entry describes only a voicemail or an unanswered call.',
          };
        }),
  },
  {
    id: 'administrative',
    rules: ['docket-administrative'],
    run: ({ entries }) =>
      entries.flatMap((e): Flag[] => {
        const t = fold(e.current.description);
        if (!readable(e)) return [];
        const named = NAMED_ADMIN.test(t);
        if (!named && !SIMILAR_ADMIN.test(t)) return [];
        const mixed = actions(t).some((a) => a !== 'correspond' && a !== 'meet') || !single(t);
        return [
          {
            entry: e,
            level: 'concern',
            issue: mixed ? 'May include administrative work' : 'Looks like administrative work',
            why: named
              ? 'The Handbook lists this kind of task as an administrative service. Those are office overhead and are not paid separately.'
              : 'This resembles the administrative services LAO treats as office overhead, though the Handbook does not name it.',
            suggestion: {
              text: 'If part of this needed a lawyer’s or clerk’s skill, say what. If not, leave it out of the reviewed log.',
              edit: { type: 'append', text: `; ${blank('the legal work this involved')}` },
            },
            confidence: named && !mixed ? 'high' : named ? 'medium' : 'low',
            because: named && !mixed ? 'The only task described is one the Handbook lists.' : 'It depends on what the work involved, which the entry doesn’t show.',
          },
        ];
      }),
  },
  {
    id: 'account-preparation',
    rules: ['docket-account-preparation'],
    run: ({ entries, book }) => {
      const max = book.number('docket-account-preparation', 'maxHours', 0.2);
      const billing = entries.filter((e) => readable(e) && ACCOUNT_WORK.test(fold(e.current.description)) && !/bank|credit|accounts? receivable/.test(fold(e.current.description)));
      const over = billing.filter((e) => (e.current.hours ?? 0) > max + 0.001);
      const flags = over.map((e): Flag => {
        const only = single(e.current.description);
        return {
          entry: e,
          level: only ? 'conflict' : 'concern',
          issue: `More than ${h(max)} hours to prepare an account`,
          why: `LAO allows at most ${h(max)} hours for preparing an account in family and child protection matters. ${h(e.current.hours!)} is recorded.`,
          suggestion: only
            ? { text: `Reduce this to ${h(max)} hours, the most LAO allows.`, edit: { type: 'set', field: 'hours', value: max } }
            : { text: 'Separate the billing time from the other work and keep it within the limit.' },
          confidence: only ? 'high' : 'medium',
          because: only ? 'The entry describes only account preparation.' : 'The entry also describes other work.',
        };
      });
      const total = billing.reduce((n, e) => n + (e.current.hours ?? 0), 0);
      if (!over.length && billing.length > 1 && total > max + 0.001)
        flags.push({
          entry: null,
          related: billing,
          level: 'concern',
          issue: 'Account preparation adds up',
          why: `${billing.length} entries for preparing accounts come to ${h(total)} hours. The limit is ${h(max)} hours for an account.`,
          suggestion: { text: 'Check that these relate to separate accounts.' },
          confidence: 'medium',
          because: 'The limit applies to each account, and the log doesn’t show which account each entry was for.',
        });
      return flags;
    },
  },
  {
    id: 'service-forms',
    rules: ['docket-service-forms'],
    run: ({ entries, book }) => {
      const max = book.number('docket-service-forms', 'maxHours', 0.2);
      return entries
        .filter((e) => readable(e) && SERVICE_FORM.test(fold(e.current.description)) && (e.current.hours ?? 0) > max + 0.001)
        .map((e): Flag => {
          const only = single(e.current.description) && specificWords(e.current.description.replace(/confirmation|affidavit|service|form|motion/gi, '')).length <= 2;
          return {
            entry: e,
            level: only ? 'conflict' : 'concern',
            issue: `More than ${h(max)} hours for a basic form`,
            why: `LAO’s billing tips say not to bill more than ${h(max)} hours for affidavits of service and confirmation forms.`,
            suggestion: only
              ? { text: `Reduce this to ${h(max)} hours.`, edit: { type: 'set', field: 'hours', value: max } }
              : { text: 'Separate the form from the other work.' },
            confidence: only ? 'high' : 'medium',
            because: only ? 'The entry describes only one of the forms LAO names.' : 'The entry also describes other work.',
          };
        });
    },
  },
  {
    id: 'waiting',
    rules: ['docket-waiting'],
    run: ({ entries }) =>
      entries
        .filter((e) => readable(e) && /\bwait(ed|ing)?\b/.test(fold(e.current.description)) && /\b(attend|appear|argu|submission)/.test(fold(e.current.description)) && mentionsAttendance(e.current.description))
        .map((e) => ({
          entry: e,
          level: 'concern',
          issue: 'Waiting time inside court time',
          why: 'Waiting must be recorded separately from the appearance, unless a trial or hearing was already under way.',
          suggestion: { text: 'Give the waiting its own entry and time.' },
          confidence: 'medium',
          because: 'The entry mentions both waiting and attending.',
        })),
  },
  {
    id: 'travel',
    rules: ['travel-authorization', 'travel-distance', 'travel-details'],
    run: ({ entries, caseRecord }) =>
      entries.flatMap((e): Flag[] => {
        if (!isService(e) || !isTravel(e.current.description)) return [];
        const status = caseRecord?.travel ?? 'unknown';
        if (status === 'authorized') {
          if (!readable(e) || (/\bto\b/.test(fold(e.current.description)) && specificWords(e.current.description).length >= 3)) return [];
          return [
            {
              entry: e,
              level: 'suggestion',
              issue: 'Travel details incomplete',
              why: 'Accounts must show the date, purpose and destination of travel.',
              suggestion: { text: 'Add the destination and purpose.', edit: { type: 'append', text: `; to ${blank('destination')}, for ${blank('purpose of the trip')}` } },
              confidence: 'medium',
              because: 'The wording is short, and the destination or purpose isn’t clear from it.',
            },
          ];
        }
        const refused = status === 'not-authorized';
        return [
          {
            entry: e,
            level: refused ? 'conflict' : 'concern',
            issue: refused ? 'Travel without authorization' : 'Travel authorization not confirmed',
            why:
              'LAO does not pay for travel time without authorization in advance. Travel inside the Greater Toronto Area is not payable.' +
              (refused ? ' This case is recorded as having no travel authorization.' : ''),
            suggestion: refused
              ? { text: 'Leave this out of the reviewed log, or update the case if travel has since been authorized.', edit: { type: 'exclude' } }
              : { text: caseRecord ? 'Check the certificate and record the answer on the case.' : 'Check the certificate. Linking this log to a case lets the answer be recorded.' },
            confidence: refused ? 'high' : 'medium',
            because: refused ? 'It relies on the travel setting you recorded for this case.' : 'The entry is travel time. Whether it was authorized isn’t recorded here.',
          },
        ];
      }),
  },
  {
    id: 'staff-instruction',
    rules: ['docket-staff-instruction'],
    run: ({ entries }) => {
      const gives = entries.filter((e) => readable(e) && DELEGATION.test(fold(e.current.description)));
      return gives.map((e): Flag => {
        const other = entries.find(
          (o) => o !== e && o.current.date === e.current.date && ['clerk', 'student'].includes(timekeeperRole(o.current.timekeeper)) && RECEIVES.test(fold(o.current.description)),
        );
        return {
          entry: e,
          ...(other ? { related: [other] } : {}),
          level: 'concern',
          issue: other ? 'Instructions billed on both sides' : 'Time instructing staff',
          why: other
            ? `This entry gives instructions and entry ${other.position} receives them on the same day. LAO’s tips say not to bill both.`
            : 'LAO’s tips say not to bill both the giving and the receiving of instructions to staff.',
          suggestion: other ? { text: 'Keep one of the two.' } : { text: 'Check that nobody has also recorded receiving these instructions.' },
          confidence: other ? 'high' : 'low',
          because: other ? 'Both sides appear in this log.' : 'Only one side appears in this log.',
        };
      });
    },
  },
  {
    id: 'uncontested-divorce',
    rules: ['family-uncontested-divorce'],
    run: ({ entries }) =>
      entries
        .filter((e) => readable(e) && /\b(uncontested|simple|joint|no.issue) divorce\b/.test(fold(e.current.description)))
        .map((e) => ({
          entry: e,
          level: 'concern',
          issue: 'Uncontested divorce work',
          why: 'No legal fees are payable for an uncontested divorce, even when coverage is authorized. Only disbursements are.',
          suggestion: { text: 'If this work was for other contested issues, say which. If not, leave it out.', edit: { type: 'append', text: `; ${blank('the contested issue this related to')}` } },
          confidence: 'medium',
          because: 'The divorce may have been completed together with contested issues, which is treated differently.',
        })),
  },
];

export function countedHours(e: LogEntry, divisor: number): number {
  const role = timekeeperRole(e.current.timekeeper);
  return (e.current.hours ?? 0) / (role === 'clerk' || role === 'student' ? divisor : 1);
}
