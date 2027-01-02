/** Plain pattern matching on docket wording. Nothing here guesses at facts; it only sorts words. */

export function fold(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokens(text: string): string[] {
  return fold(text).match(/[a-z0-9][a-z0-9'./-]*/g)?.map((t) => t.replace(/[.'/-]+$/, '')) ?? [];
}

const STOP = new Set(
  'a an and as at be before by for from her his in into is it its my of off on or our out over re regarding s she he so than that the their them then there these they this to under up upon was were which who will with within your about after all also any each her him us we you i no not per via while during between both same this week today further continued cont continue additional some'.split(' '),
);

/** Words that say what kind of work was done but nothing about this file. */
const GENERIC = new Set(
  (
    'review reviewed reviewing draft drafted drafting prepare prepared preparing preparation prep call calls called calling telephone telephoned phone phoned tel tc t/c email emails emailed e-mail e-mails letter letters correspondence corresponded meet meeting met meetings research researched researching work worked working attend attended attending attendance discuss discussed discussion discussions conference confer consult consulted follow follow-up followup revise revised revising revisions read reading write writing wrote send sent sending receive received reply replied respond response report reporting reported update updated updating finalize finalized edit edited editing organize ' +
    'file files document documents documentation docs doc client clients client\'s counsel opposing other side party parties lawyer court matter matters misc miscellaneous various general materials material case legal law issue issues thing things stuff trial notes note item items task tasks services service message messages text texts etc admin administrative fax faxed dictate dictated dictating speak spoke speaking oc opp tcw tcf tct msg msgs cl ct corr'
  ).split(' '),
);

/** Words that carry information about this file in particular. */
export function specificWords(text: string): string[] {
  return tokens(text).filter((t) => t.length > 1 && !STOP.has(t) && !GENERIC.has(t) && !/^\d+(\.\d+)?$/.test(t));
}

/** The first phrase LAO itself names as insufficient, if the whole description is one. */
export function namedByLao(text: string): boolean {
  const bare = tokens(text).join(' ');
  return /^(trial prep(aration)?|preparation for trial|prep(are)? for trial|letters? to (opposing |other )?counsel)$/.test(bare);
}

/* ------------------------------------------------- kinds of activity */

const LEADING_OTHER = /^(prep|draft|review|revis|research|schedul|telephone|phone|call|tel\b|t\/c|e-?mail|letter|meet|discuss|report|organi|compil|serv|fil(e|ing)\b|confirm|book|read|correspond|travel|driv|wait|updat|finali|instruct|copy|photocop)/;
const COURT_WORD = String.raw`(court|motion|conference|hearing|trial|tbst|to be spoken to|first appearance|assignment court|dro|pre-?trial)`;
/** A conference held by phone or video with a client or counsel is a meeting, not an appearance. */
const NOT_COURT = /\b(tele|tel |telephone |phone |video |zoom )-?conf(erence)?s?( calls?)?\b(?! (before|with (justice|the (court|judge))))|\bconf(erence)? calls?\b/g;
const ATTENDS = new RegExp(String.raw`\b(attend|appear)(ed|ing|ance|s)?\b(?:(?!\b(?:calls?|meetings?|mediation)\b)[^.;])*\b${COURT_WORD}\b|\bcourt (attendance|appearance)\b|\b(at|in) court\b`);
const COURT_LEAD = new RegExp(String.raw`^(case conference|settlement conference|trial management conference|motion|trial|hearing|court|tbst|first appearance)\b(?! (brief|materials?|record|book|prep|preparation|confirmation|documents?|notice|form|date|scheduling|fees?))`);

export function isCourtAttendance(text: string): boolean {
  const t = fold(text).replace(NOT_COURT, 'call');
  if (/\b(preparatory|telephone|tel|phone)\b.*\bconference with (client|counsel)\b/.test(t)) return false;
  if (/^(attend|attended|attending) (to|on|upon)\b/.test(t)) return false;
  if (LEADING_OTHER.test(t)) return false;
  return ATTENDS.test(t) || COURT_LEAD.test(t);
}

/** Mentions attending court anywhere, whatever the entry opens with. */
export const mentionsAttendance = (text: string) => ATTENDS.test(fold(text).replace(NOT_COURT, 'call'));

/** Preparation and an appearance recorded in one entry. */
export function mixesPreparationAndCourt(text: string): boolean {
  const t = fold(text).replace(NOT_COURT, 'call');
  if (/\bprep(are|aration|ared|aring)? (for|to) (and )?attend(ance)?\b(?! (at|on)\b)/.test(t) && !/\band attend/.test(t)) return false;
  const attends = ATTENDS.test(t) || isCourtAttendance(text);
  // "Status review" is a kind of hearing, not a review of something.
  const prepares = /\b(prep|prepare[ds]?|preparing|preparation|draft(ed|ing)?|review(ed|ing)?)\b/.test(t.replace(/\bstatus review\b/g, ''));
  return attends && prepares && !/\bafter (court|the motion|the conference)\b/.test(t);
}

const NATURE =
  /\b(motions?|case conference|settlement conference|trial management|pre-?trial|trial|adjourn\w*|first appearance|temporary care|care and custody|status review|summary judgment|to be spoken to|tbst|assignment court|default hearing|focused hearing|openness|dro|conference|trial audit|scheduling|costs|contempt|refraining|uncontested|examination|questioning)\b/;

export function namesCourtNature(text: string): boolean {
  // "Hearing re disclosure dispute" says what it was about, in the lawyer's own words.
  return NATURE.test(fold(text)) || (/\b(hearing|court|appearance|attendance) (re|regarding|on|for|about)\b/.test(fold(text)) && specificWords(text.replace(/^.*?\b(re|regarding|on|for|about)\b/i, '')).length > 0);
}

export function isTrialAttendance(text: string): boolean {
  const t = fold(text);
  return isCourtAttendance(text) && /\btrial\b/.test(t) && !/\btrial (management|scheduling|audit|coordinator|date|office)\b/.test(t);
}

export const mentionsCourt = (text: string) => /\b(court|trial|hearing)\b/.test(fold(text));

export function isAdjournment(text: string): boolean {
  const t = fold(text);
  if (!isCourtAttendance(text)) return false;
  if (/\b(to be spoken to|tbst|trial audit|assignment court|trial scheduling|adjournment|to adjourn|speak to (the )?matter|not reached)\b/.test(t)) return true;
  // Adjourned with nothing argued or decided.
  return /\badjourned\b/.test(t) && !/\b(argued|submissions|evidence|heard|order|granted|dismissed|endorsement|consent|timetable|conference|directions)\b/.test(t);
}

const CORRESPONDENCE = /\b(letters?|e-?mails?|e-?mailed|correspondence|text messages?|texts?|texted)\b/;
const CORRESPONDENCE_LEAD =
  /^(?:(?:draft|write|wrote|prepare|send|sent|receive|received|review|reviewed|read|exchange|exchanged|reply|respond|revise|short|brief|further|long|detailed|\d+|two|three|four|five|six|seven|eight|nine|ten|several|multiple|various|a|an|of|and|the|to|in|ing|ed)\s+)*(?:letters?|e-?mails?|e-?mailed|e-?mailing|correspondence|text(?:s|ed)?(?: messages?)?)\b/;

export function isCorrespondence(text: string): boolean {
  const t = fold(text);
  return CORRESPONDENCE_LEAD.test(t) && actions(text).every((a) => a === 'correspond' || a === 'review' || a === 'draft');
}

const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** How many letters or emails an entry says it covers. Null when it is plural but uncounted. */
export function correspondenceCount(text: string): number | null {
  // "Emails (3)" and "emails x3" give the number afterwards.
  const t = fold(text).replace(/\b(letters?|e-?mails?|texts?) ?(?:\((\d{1,3})\)|x ?(\d{1,3})\b)/g, (_, noun: string, a?: string, b?: string) => `${a ?? b} ${noun}`);
  const counted = [...t.matchAll(/\b(\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:\w+\s+)?(letters?|e-?mails?|texts?|text messages?)\b/g)];
  if (counted.length) return counted.reduce((n, m) => n + (NUMBER_WORDS[m[1]!] ?? Number(m[1])), 0);
  if (/\b(letters|e-?mails|texts|text messages|exchange|exchanged|correspondence)\b/.test(t) && !/^e-?mails? (to|from)\b/.test(t)) return null;
  return CORRESPONDENCE.test(t) ? 1 : null;
}

export function isVoicemail(text: string): boolean {
  return /\bvoice ?-?mails?\b|\bl?vm\b|\bleft (a |detailed |another )?(voice )?(message|msg)\b|\bno answer\b|\b(did not|didn't) answer\b|\bunanswered\b|\bline (was )?busy\b|\bbusy signal\b/.test(fold(text));
}

/** True when the entry also describes a live conversation or other work. */
export function voicemailWithOtherWork(text: string): boolean {
  // Listening to a message is still only the message.
  const t = fold(text).replace(/^(review\w*|listen\w* to|receiv\w*|retriev\w*|check\w*) (an? |the |\d+ )?(voice ?-?mails?|vm)\b/, 'voicemail');
  return /\b(spoke|discuss\w*|conversation|returned (the )?call|call(ed)? back|then|e-?mail\w*|letter|draft\w*|review\w*|prepar\w*|meet\w*)\b/.test(t);
}

export const NAMED_ADMIN = /\b(typ(?:ing|ed)(?! of)|fax(?:ing|ed)|photocop\w*|collat\w*|bind(?:ing)?|bound|(?:schedul\w*|book\w*|arrang\w*) (?:an? |the |client |new )*(?:appointments?|meetings?|interviews?)|appointment scheduling)\b/;
export const SIMILAR_ADMIN = /\b(scann(?:ing|ed)|scan (?:and|documents?|disclosure|materials?|file)\b|print(?:ing|ed)|mail(?:ing|ed) out|open(?:ing|ed)? (?:the |a |new )*file\b|clos(?:e|ing|ed) (?:the )?file\b|sav(?:e|ing|ed) (?:documents|emails|files) to|diari[sz]\w*|filing of papers)\b/;

const ACTION_PATTERNS: [string, RegExp][] = [
  ['draft', /\b(draft\w*|prepar\w*|writ(e|ing)|wrote|revis\w*|finali[sz]\w*|edit(ed|ing)?|updat(e|ed|ing))\b/],
  ['review', /\b(review\w*|read|reading|consider(ed|ing)?|analy[sz]\w*)\b/],
  ['call', /\b(telephone\w*|phone[ds]?|calls?|called|t\/c|tc|spoke|teleconference)\b/],
  ['correspond', /\b(e-?mail\w*|letters?|correspondence|text messages?|texted)\b/],
  ['meet', /\b(meet(ing|ings)?|met|interview\w*)\b/],
  ['research', /\bresearch\w*\b/],
  ['attend', /\b(attend\w*|appear(ed|ing|ance)?)\b/],
  ['serve', /\b(serv(e|ed|ing)|fil(e|ed|ing) (?:the |of )?(?:motion|affidavit|materials|documents|brief|application|answer))\b/],
  ['travel', /\btravel\w*\b/],
  ['negotiate', /\bnegotiat\w*\b/],
];

/** The distinct kinds of work an entry describes. */
export function actions(text: string): string[] {
  const t = fold(text);
  return ACTION_PATTERNS.filter(([, p]) => p.test(t)).map(([name]) => name);
}

/** Separate tasks strung together, counted by the clauses that begin with their own verb. */
export function taskCount(text: string): number {
  return fold(text)
    .split(/;|,|\.\s|\band\b|\bthen\b|&|\+/)
    .filter((clause) => {
      const c = clause.trim();
      return /^(draft|prepar|writ|wrote|revis|finali|edit|updat|review|read|telephon|phone|call|t\/c|spoke|e-?mail|letter|correspond|meet|met|interview|research|attend|appear|serv|fil(e|ed|ing)\b|negotiat|discuss|report|travel|organi[sz])/.test(c);
    }).length;
}

export function isTravel(text: string): boolean {
  const t = fold(text);
  if (/\btravel (consent|letter|document|ban|order|restriction|plan|itinerary|motion|with (the )?child)/.test(t)) return false;
  return /^(return )?travel(l?ing|l?ed)?\b|\btravel time\b|\btravel(l?ing|l?ed)? (to|from|to and from) (the )?(court|courthouse|client|office|jail|\d)|^driv(e|ing|en|ove)\b|\bmileage\b/.test(t);
}

/** Time spent at an examination or a mediation, which is described by the event itself. */
export function isOtherAttendance(text: string): boolean {
  return /^attend\w*\b[^.;]*\b(questioning|examination|discover(y|ies)|mediation|assessment)\b/.test(fold(text));
}

/** Similarity of two descriptions, from 0 to 1, by shared words. */
export function similarity(a: string, b: string): number {
  const [x, y] = [new Set(tokens(a)), new Set(tokens(b))];
  if (!x.size || !y.size) return 0;
  const shared = [...x].filter((t) => y.has(t)).length;
  return shared / (x.size + y.size - shared);
}

export type TimekeeperRole = 'clerk' | 'student' | 'lawyer' | 'unknown';

export function timekeeperRole(name: string): TimekeeperRole {
  const t = fold(name);
  if (!t) return 'unknown';
  if (/\b(clerk|paralegal|lc)\b/.test(t)) return 'clerk';
  if (/\b(student|articling|articled|sal)\b/.test(t)) return 'student';
  return 'lawyer';
}
