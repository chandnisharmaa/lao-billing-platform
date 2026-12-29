import { rule } from './define';

export const DOCKET_RULES = [
  rule({
    id: 'docket-times',
    name: 'Start and end times for services of half an hour or more',
    category: 'dockets',
    explanation:
      'The detailed account must show a start time and an end time for every service that took half an hour or longer. Shorter services need a date and a duration, but not times of day.',
    sources: [
      { documentId: 'rules', locator: 's. 63(1)(a)(iii), p. 41', pdfPage: 41, quote: 'the start and end time for services of one half hour or more' },
      { documentId: 'tariff', locator: 's. 2.5.1, p. 54', pdfPage: 54, quote: 'Times of day are required for all services of a half-hour or more' },
      { documentId: 'family-tips', locator: '“Dos and don’ts for dockets”', quote: 'always include times of day for all services of 0.5 hours or more' },
    ],
    tags: ['time of day', 'from', 'to', '0.5'],
    params: { thresholdHours: 0.5 },
  }),
  rule({
    id: 'docket-court-times',
    name: 'Start and end times for every court attendance',
    category: 'dockets',
    explanation: 'Every court or tribunal attendance needs its start and end time, however short it was.',
    sources: [
      { documentId: 'rules', locator: 's. 63(1)(a)(ii), p. 41', pdfPage: 41, quote: 'the start and end times for each court or tribunal proceeding' },
      { documentId: 'submitting', locator: 'Item 5, p. 1', pdfPage: 1, quote: 'specify the times of court attendances and the nature of court attendances' },
    ],
    tags: ['court', 'attendance', 'hearing'],
  }),
  rule({
    id: 'docket-tenths',
    name: 'Time recorded in tenths of an hour',
    category: 'dockets',
    explanation: 'Time is recorded in tenths of an hour. Quarter hours such as 0.25, and minutes, do not fit that unit. LAO’s tips give the example “0.2 hours,” not “10 minutes.”',
    sources: [
      { documentId: 'rules', locator: 's. 63(1)(a)(i), p. 41', pdfPage: 41, quote: 'the date and duration of the services, billed in tenths of an hour' },
      { documentId: 'family-tips', locator: '“Dos and don’ts for dockets”', quote: 'detail hours and portions of hours, not minutes' },
    ],
    tags: ['0.1', 'minutes', 'increments', 'rounding'],
  }),
  rule({
    id: 'docket-date-duration',
    name: 'Date and duration for every service',
    category: 'dockets',
    explanation: 'Each service in the detailed account needs the date it was provided and how long it took.',
    sources: [
      { documentId: 'rules', locator: 's. 63(1)(a)(i), p. 41', pdfPage: 41, quote: 'the date and duration of the services' },
      { documentId: 'tariff', locator: 's. 2.5.1, p. 54', pdfPage: 54, quote: 'include dates and actual time spent for all services recorded in tenths of an hour' },
    ],
    tags: ['missing', 'actual time'],
  }),
  rule({
    id: 'docket-description',
    name: 'Full description of the service',
    category: 'dockets',
    explanation:
      'The detailed account must describe each service fully: what was done, where, and who did it. LAO says dockets must let it determine what work was done on the date docketed.',
    sources: [
      { documentId: 'rules', locator: 's. 63(1)(a), p. 41', pdfPage: 41, quote: 'a detailed account that contains a full description of the legal aid services provided by the roster member, in chronological order' },
      { documentId: 'tariff', locator: 's. 2.5.1, p. 54', pdfPage: 54, quote: 'describe the services provided in detail (e.g., what service, where the service was provided, who provided the service)' },
      { documentId: 'dockets-page', locator: 'Opening section', quote: 'Your dockets must contain sufficient detail to allow LAO to determine what work was done on the date docketed.' },
    ],
    tags: ['detail', 'vague', 'narrative'],
  }),
  rule({
    id: 'docket-generic',
    name: 'Generic descriptions are not enough',
    category: 'dockets',
    explanation:
      'LAO’s tips for family lawyers name “trial prep” and “letter to counsel” as examples of generic descriptions that are insufficient, and say they may lead to an account not being paid when discretion is requested.',
    sources: [
      { documentId: 'family-tips', locator: '“When you submit a bill for payment of tariff”', quote: 'Generic or boiler plate descriptions such as trial prep or letter to counsel are insufficient.' },
      { documentId: 'dockets-page', locator: 'Opening section', quote: 'Incomplete or vague dockets may result in payment reduction or a recovery following an audit.' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['boilerplate', 'vague', 'trial prep', 'letter to counsel'],
  }),
  rule({
    id: 'docket-order',
    name: 'Services listed in chronological order',
    category: 'dockets',
    explanation: 'The detailed account must list services by date, earliest first.',
    sources: [
      { documentId: 'rules', locator: 's. 63(1)(a), p. 41', pdfPage: 41, quote: 'in chronological order' },
      { documentId: 'submitting', locator: 'Item 2, p. 1', pdfPage: 1, quote: 'list services provided in chronological order' },
    ],
    tags: ['order', 'sequence', 'sort'],
  }),
  rule({
    id: 'docket-court-nature',
    name: 'Nature of each court attendance',
    category: 'dockets',
    explanation:
      'Say what each appearance was: motion, case conference, settlement conference, trial management conference, adjournment, trial day and so on, and what came of it. Some appearances add tariff hours and others do not. LAO treats a court attendance as an adjournment unless the account says otherwise.',
    sources: [
      { documentId: 'tariff', locator: 's. 4.2.5, p. 145', pdfPage: 145, quote: 'It is important that you advise as to the nature of court attendances and the outcome.' },
      { documentId: 'tariff', locator: 's. 4.2.1, p. 143', pdfPage: 143, quote: 'Court attendances are treated as adjournments unless your account indicates otherwise.' },
      { documentId: 'family-tips', locator: '“When you submit a bill for payment of tariff”', quote: 'ALWAYS indicate the exact nature of each court appearance' },
    ],
    tags: ['court', 'motion', 'conference', 'outcome'],
  }),
  rule({
    id: 'docket-prep-separate',
    name: 'Preparation kept separate from attendance',
    category: 'dockets',
    explanation: 'On a court day, record preparation and attendance as separate entries. LAO uses the split to work out the tariff maximum.',
    sources: [
      {
        documentId: 'tariff',
        locator: 's. 2.5.1, p. 54',
        pdfPage: 54,
        quote: 'Failure to properly identify the services performed on a court day and distinguish preparation time from attendance will affect our ability to calculate the appropriate tariff maximum.',
      },
    ],
    tags: ['block billing', 'combined', 'preparation'],
  }),
  rule({
    id: 'docket-lunch',
    name: 'Lunch recess on court days',
    category: 'dockets',
    explanation: 'Account for the lunch recess on long court days. If the docket does not, LAO’s tips say it will deduct at least half an hour from the court time.',
    sources: [
      { documentId: 'family-tips', locator: '“Dos and don’ts for dockets”', quote: 'LAO will deduct at least half-an-hour from your court time if you do not account for this' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['court', 'recess', 'break'],
  }),
  rule({
    id: 'docket-waiting',
    name: 'Waiting time at court',
    category: 'dockets',
    explanation:
      'Record waiting separately from the appearance itself. Waiting counts toward the capped hours or tariff maximum. Once a trial or hearing has started, waiting during it is treated as attendance, except lunch.',
    sources: [
      { documentId: 'tariff', locator: 's. 4.2.6, p. 145', pdfPage: 145, quote: 'Waiting time must be billed separately from the actual appearance time.' },
      { documentId: 'family-tips', locator: '“Dos and don’ts for dockets”, “Do not bill for”', quote: 'your waiting time at court in your court attendance time' },
    ],
    tags: ['waiting', 'court', 'attendance'],
  }),
  rule({
    id: 'docket-voicemail',
    name: 'Voicemail and unanswered calls are not billed',
    category: 'dockets',
    explanation: 'LAO’s tips tell family lawyers not to bill for voicemail messages, sent or received, or for calls nobody answered.',
    sources: [{ documentId: 'family-tips', locator: '“Dos and don’ts for dockets”, “Do not bill for”', quote: 'voicemail messages (sent or received) or unanswered phone calls' }],
    areas: ['family', 'child-protection'],
    tags: ['voicemail', 'message', 'telephone', 'no answer'],
  }),
  rule({
    id: 'docket-staff-instruction',
    name: 'Instructing staff is not billed twice',
    category: 'dockets',
    explanation: 'Do not bill both the lawyer’s time giving instructions to a clerk or staff and the clerk’s time receiving them.',
    sources: [
      {
        documentId: 'family-tips',
        locator: '“Dos and don’ts for dockets”, “Do not bill for”',
        quote: 'time spent instructing staff and clerks, PLUS time spent by your clerk and staff receiving your instructions',
      },
    ],
    areas: ['family', 'child-protection'],
    tags: ['clerk', 'student', 'delegation', 'duplicate'],
  }),
  rule({
    id: 'docket-double-review',
    name: 'Documents already reviewed by a clerk',
    category: 'dockets',
    explanation: 'Do not bill for reviewing documents that a clerk or staff member has also billed for reviewing.',
    sources: [{ documentId: 'family-tips', locator: '“Dos and don’ts for dockets”, “Do not bill for”', quote: 'reviewing documents that your clerk or staff has also billed for reviewing' }],
    areas: ['family', 'child-protection'],
    tags: ['clerk', 'review', 'duplicate'],
  }),
  rule({
    id: 'docket-service-forms',
    name: 'Affidavits of service and confirmation forms',
    category: 'dockets',
    explanation: 'LAO’s tips cap affidavits of service and confirmation forms at 0.2 hours, because they are basic fill-in-the-blank documents.',
    sources: [
      { documentId: 'family-tips', locator: '“Dos and don’ts for dockets”, “Do not bill for”', quote: 'more than 0.2 hrs for Affidavits of Service and Confirmation forms' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['affidavit of service', 'confirmation of motion', 'form 14c', 'form 17f'],
    params: { maxHours: 0.2 },
  }),
  rule({
    id: 'docket-account-preparation',
    name: 'Time spent preparing accounts',
    category: 'dockets',
    explanation: 'Preparing the account is not paid, except in family law and child protection matters, where the maximum is 0.2 hours.',
    sources: [
      {
        documentId: 'tariff',
        locator: 's. 2.5.1, p. 54',
        pdfPage: 54,
        quote: 'You are not allowed fees for the preparation of accounts except in family law matters where the maximum for preparing an account is 0.2 hours.',
      },
      { documentId: 'rules', locator: 'Sch. 2, Table 9, items 1 and 20, pp. 97, 99', pdfPage: 97, quote: 'with billing being allowed to a maximum of 0.2 hours' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['billing', 'invoice', 'reporting'],
    params: { maxHours: 0.2 },
  }),
  rule({
    id: 'docket-administrative',
    name: 'Administrative work is overhead',
    category: 'dockets',
    explanation:
      'Administrative services are part of office overhead and are not paid separately. The handbook’s examples are typing documents, faxing and photocopying, collating and binding, telephone calls, and appointment scheduling. Law clerk services such as client interviews, summarizing disclosure and drafting are different and can be billed.',
    sources: [
      { documentId: 'tariff', locator: 's. 2.2.6, p. 41', pdfPage: 41, quote: 'Administrative services are not separately compensated.' },
      { documentId: 'tariff', locator: 's. 2.2.6, p. 42', pdfPage: 42, quote: 'Examples of administrative services include' },
    ],
    tags: ['photocopying', 'faxing', 'typing', 'scheduling', 'binding', 'overhead'],
  }),
  rule({
    id: 'docket-correspondence',
    name: 'Correspondence at one tenth of an hour',
    category: 'dockets',
    explanation:
      'Each letter, in or out, is billed at 0.1 hours. If one took longer, the docket should say why and how it advanced the case. Emails and text messages count as correspondence when they do the work of a letter.',
    sources: [
      { documentId: 'tariff', locator: 's. 4.2.2, p. 143', pdfPage: 143, quote: 'Correspondence should be billed at the rate of one-tenth of an hour for both incoming and outgoing mail.' },
      { documentId: 'tariff', locator: 's. 4.2.2, p. 143', pdfPage: 143, quote: 'please explain why more time was needed and how this correspondence advanced the client’s case' },
      { documentId: 'tariff', locator: 's. 4.2.2, p. 144', pdfPage: 144, quote: 'correspondence is not limited to letters but can include emails and text messages' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['letter', 'email', 'text message', '0.1'],
    params: { hoursEach: 0.1 },
  }),
  rule({
    id: 'docket-letter-copies',
    name: 'Copies of the same letter',
    category: 'dockets',
    explanation: 'A letter sent to several people is billed once. Copies to the client or the district office do not add to the fee.',
    sources: [
      { documentId: 'tariff', locator: 's. 4.2.2, p. 143', pdfPage: 143, quote: 'The fee for a letter sent is not increased if a number of copies of that letter are sent' },
      { documentId: 'family-tips', locator: '“When you submit a bill for payment of tariff”', quote: 'cc‑ing a letter to multiple parties should not be billed as multiple letters' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['cc', 'copies', 'letter'],
  }),
  rule({
    id: 'docket-discount',
    name: 'Docketing more time than you bill',
    category: 'dockets',
    explanation: 'If a docket shows more time than you want LAO to pay, say so on the docket.',
    sources: [{ documentId: 'dockets-page', locator: 'Note, opening section', quote: 'If your dockets indicate more time than you wish to bill LAO (discounting), please just indicate that on your dockets.' }],
    tags: ['discount', 'reduced', 'courtesy'],
  }),
  rule({
    id: 'docket-computer-generated',
    name: 'Dockets must be typed and attached',
    category: 'dockets',
    explanation: 'Hourly accounts need detailed dockets attached online when the account is submitted. They must be computer generated, not handwritten.',
    sources: [
      { documentId: 'submitting', locator: 'Item 1, p. 1', pdfPage: 1, quote: 'are computer generated (not handwritten)' },
      { documentId: 'tariff', locator: 's. 2.5.1, p. 54', pdfPage: 54, quote: 'You are required to attach your detailed dockets online for all non-block fee account.' },
    ],
    tags: ['attach', 'handwritten', 'online'],
  }),
  rule({
    id: 'docket-retention',
    name: 'Keep records for six years',
    category: 'dockets',
    explanation: 'Keep detailed accounts, orders, outcomes and proof of each item for at least six years after the end of the year the account was submitted.',
    sources: [
      {
        documentId: 'rules',
        locator: 's. 63(3), p. 42',
        pdfPage: 42,
        quote: 'A roster member shall retain the records described in subsections (1) and (2) for at least six years after the end of the year in which the account that relates to those records is submitted',
      },
    ],
    tags: ['records', 'audit', 'retention'],
  }),
  rule({
    id: 'docket-actual-reasonable',
    name: 'Fees must be actual, reasonable and necessary',
    category: 'dockets',
    explanation: 'Billed fees must be actual, reasonable and necessary, measured by what a properly informed private client of modest means would pay for the same services.',
    sources: [
      { documentId: 'rules', locator: 's. 58(1)(d), p. 38', pdfPage: 38, quote: 'actual, reasonable and necessary to the standard of what a reasonable privately paying client of modest means' },
    ],
    tags: ['modest means', 'reasonable', 'standard'],
  }),
  rule({
    id: 'docket-accuracy',
    name: 'Accounts must be accurate',
    category: 'dockets',
    explanation: 'The lawyer is responsible for making sure the online account, the detailed account and everything sent with them are accurate, with no material errors or omissions. That includes the work of clerks, students and agents.',
    sources: [
      { documentId: 'rules', locator: 's. 58(1)(c), p. 38', pdfPage: 38, quote: 'ensure that the following are accurate and do not contain any material errors or omissions' },
      { documentId: 'dockets-page', locator: 'Opening section', quote: 'Dockets must be accurate in order to support your billed accounts.' },
    ],
    tags: ['accurate', 'error', 'inconsistent', 'overlap'],
  }),
  rule({
    id: 'docket-no-resubmission',
    name: 'Do not bill the same work twice',
    category: 'dockets',
    explanation: 'Work and disbursements that were already billed are not to be billed again. Bill only what is new.',
    sources: [{ documentId: 'tariff', locator: 's. 2.6, p. 56', pdfPage: 56, quote: 'Do not resubmit or re-bill any work or disbursements previously billed' }],
    tags: ['duplicate', 'rebill', 'resubmit'],
  }),
];
