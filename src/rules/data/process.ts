import { rule } from './define';

export const PROCESS_RULES = [
  /* ----------------------------------------------------- authorizations */
  rule({
    id: 'auth-obtain-first',
    name: 'Get every available authorization before billing',
    category: 'authorizations',
    explanation: 'Seek all authorizations the case qualifies for before you bill. LAO pays only to the tariff maximum on the certificate and will send you back for authorizations before it considers discretion.',
    sources: [
      { documentId: 'tariff', locator: 's. 2.9, p. 67', pdfPage: 67, quote: 'counsel must seek and obtain all available authorizations on a certificate before billing' },
      { documentId: 'family-tips', locator: '“Before you bill”', quote: 'Obtain all possible amendments/authorizations from the district office before starting your on‑line account.' },
      { documentId: 'acknowledgement', locator: 'p. 2', pdfPage: 2, quote: 'A roster member must seek all available authorizations on behalf of the client where additional legal services corresponding to those authorizations are required.' },
    ],
    tags: ['amendment', 'contested issue', 'before billing'],
  }),
  rule({
    id: 'auth-opinion-letter',
    name: 'Opinion letter with authorization requests',
    category: 'authorizations',
    explanation: 'Requests for further family law authorizations go to the Director-General with an opinion letter.',
    sources: [
      { documentId: 'tariff', locator: 's. 4.2, p. 143', pdfPage: 143, quote: 'An opinion letter to the Director-General must accompany all requests for authorization' },
      { documentId: 'tariff', locator: 's. 1.8, p. 26', pdfPage: 26, quote: 'you can request additional time issue allotments as a case progresses, although a detailed opinion letter is also required' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['opinion letter', 'director-general', 'amendment'],
  }),
  rule({
    id: 'auth-inadequate-tariff',
    name: 'Tell LAO promptly when the tariff will not be enough',
    category: 'authorizations',
    explanation:
      'If you can see that a tariff maximum is clearly inadequate, promptly give LAO the details of the case and an estimate of the time and services needed, before the costs are incurred. Not doing so is a factor when the account is settled.',
    sources: [
      { documentId: 'rules', locator: 'Sch. 2, s. 6(d), p. 80', pdfPage: 80, quote: 'the roster member shall promptly advise the Corporation of the details of the case and an estimate of the time and services required' },
      { documentId: 'tariff', locator: 's. 2.9, p. 67', pdfPage: 67, quote: 'Failure to notify the Director-General prior to incurring the costs will be a factor in the settlement of your account.' },
    ],
    tags: ['notify', 'estimate', 'section 6(d)'],
  }),
  rule({
    id: 'auth-double-allotment',
    name: 'Double time allotment for the most contested issue',
    category: 'authorizations',
    explanation: 'In complicated family cases a second allotment can be authorized for the most seriously contested issue, and a double allotment for a restraining order can be added even then.',
    sources: [{ documentId: 'tariff', locator: 's. 4.4, p. 147', pdfPage: 147, quote: 'A double time issue allotment is available for the most seriously contested issue in complicated cases.' }],
    areas: ['family'],
    tags: ['double', 'complicated', 'restraining order'],
  }),
  rule({
    id: 'auth-case-management',
    name: 'Mid-level case management budget',
    category: 'authorizations',
    explanation:
      'A pre-approved budget is available when the case is exceptionally complex, is likely to exceed the available tariff, and total fees and disbursements are likely to exceed $12,000 in a family proceeding or $8,000 in a child protection proceeding other than a supervision order. LAO may refuse if most of the work is already done.',
    sources: [
      { documentId: 'rules', locator: 's. 62(2) and (4), pp. 40–41', pdfPage: 40, quote: 'is likely to exceed $12,000, in the case of a family law proceeding' },
      { documentId: 'tariff', locator: 's. 4.3, p. 146', pdfPage: 146, quote: 'Discretion is not available for case management matters.' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['budget', 'mlcm', 'complex', '12000', '8000'],
  }),
  rule({
    id: 'auth-case-management-contents',
    name: 'What a case management application includes',
    category: 'authorizations',
    explanation: 'List the steps a private client of modest means would expect to pay for, the anticipated total of fees and disbursements, and a breakdown for each step. LAO does not set budgets retroactively.',
    sources: [
      { documentId: 'rules', locator: 's. 62(3), p. 41', pdfPage: 41, quote: 'a breakdown of the fees and disbursements anticipated for each of the steps' },
      { documentId: 'tariff', locator: 's. 2.8.2, p. 65', pdfPage: 65, quote: 'LAO does not set retroactive budgets.' },
    ],
    areas: ['family', 'child-protection'],
    tags: ['budget', 'breakdown', 'steps'],
  }),
  rule({
    id: 'auth-effective-date',
    name: 'Work before the effective date',
    category: 'authorizations',
    explanation:
      'Payment covers services on or after the certificate’s effective date, unless LAO backdates it. LAO’s payment messages refer to services more than 30 days before the effective date, so ask the Lawyer Service Centre about earlier work.',
    sources: [
      { documentId: 'rules', locator: 's. 59(1)(c), p. 39', pdfPage: 39, quote: 'the services are provided on or after the effective date of the certificate' },
      { documentId: 'eft', locator: 'Code 103', quote: 'services were provided more than 30 days prior to the effective date of the certificate' },
    ],
    tags: ['effective date', 'backdate', 'retroactive'],
  }),
  rule({
    id: 'auth-cancelled',
    name: 'Work after a certificate is cancelled',
    category: 'authorizations',
    explanation: 'Work after the cancellation date is not paid, other than the steps needed to be removed as lawyer of record, or work the cancellation notice allows.',
    sources: [
      { documentId: 'rules', locator: 's. 51(4)(b) and (10), pp. 34–35', pdfPage: 34, quote: 'the roster member is prohibited from billing for any services provided on or after the effective date of the cancellation unless the certificate is reinstated retroactively' },
      { documentId: 'tariff', locator: 's. 1.9.2, p. 27', pdfPage: 27, quote: 'Fees and disbursements for work done after the date of cancellation are not paid.' },
    ],
    tags: ['cancelled', 'removal', 'record'],
  }),
  rule({
    id: 'auth-terminated',
    name: 'Work after the three-year termination date',
    category: 'authorizations',
    explanation: 'A certificate ends three years after it was issued unless LAO extends it. LAO reduces accounts for services after that date.',
    sources: [
      { documentId: 'rules', locator: 's. 45(3), p. 31', pdfPage: 31, quote: 'The certificate terminates three years after the date on which it is issued' },
      { documentId: 'eft', locator: 'Code 102', quote: 'services were provided after the three-year termination date of the certificate' },
    ],
    tags: ['termination', 'three years', 'extension'],
  }),
  rule({
    id: 'auth-exceeds-hours',
    name: 'Accounts that exceed the authorized hours',
    category: 'authorizations',
    explanation: 'Without a discretion request, an account over the authorized hours is settled at the tariff maximum.',
    sources: [
      { documentId: 'discretion-page', locator: 'Opening section', quote: 'You may only bill for the total hours allotted to the certificate—not more.' },
      { documentId: 'tariff', locator: 's. 2.9.1, p. 67', pdfPage: 67, quote: 'the account will be settled in accordance with the tariff maximum for the certificate' },
    ],
    tags: ['over', 'exceed', 'maximum'],
  }),

  /* --------------------------------------------------------- discretion */
  rule({
    id: 'discretion-test',
    name: 'The test for a discretionary increase',
    category: 'discretion',
    explanation:
      'Two things must be shown: exceptional circumstances that justify the increase, and that a reasonable, properly informed private client of modest means would pay for the services. The onus is on the lawyer.',
    sources: [
      { documentId: 'rules', locator: 's. 70(4), p. 47', pdfPage: 47, quote: 'the roster member establishes to the satisfaction of the Corporation that there were exceptional circumstances that justify authorizing the increase' },
      { documentId: 'tariff', locator: 's. 2.9.2, p. 68', pdfPage: 68, quote: 'The onus is on counsel to establish exceptional circumstances.' },
    ],
    tags: ['exceptional circumstances', 'modest means', 'rule 70', 'onus'],
  }),
  rule({
    id: 'discretion-contents',
    name: 'What a discretion request must include',
    category: 'discretion',
    explanation:
      'A brief narrative of the case, the issues, any special difficulties, the progress that resulted from the work billed, the purpose and outcome of each court attendance, and the exceptional circumstances. Use LAO’s Request for Discretion form and attach detailed dockets.',
    sources: [
      { documentId: 'tariff', locator: 's. 2.9.2, p. 68', pdfPage: 68, quote: 'The purpose and outcome of any court attendances' },
      { documentId: 'rules', locator: 's. 70(3), p. 47', pdfPage: 47, quote: 'a detailed description of the exceptional circumstances that justify an increase' },
    ],
    tags: ['narrative', 'form', 'dockets'],
  }),
  rule({
    id: 'discretion-detail',
    name: 'Naming a factor is not enough',
    category: 'discretion',
    explanation: 'Explain how each factor applied on this file and how the time spent was necessary to move it forward. LAO says it cannot infer from the outcome that an increase is appropriate.',
    sources: [
      { documentId: 'tariff', locator: 's. 2.9.5, p. 69', pdfPage: 69, quote: 'Simply indicating one of the guidelines has been met is not sufficient.' },
      { documentId: 'tariff', locator: 's. 2.9.5, p. 69', pdfPage: 69, quote: 'need to indicate how the time spent was necessary to advance the proceedings and achieve resolution' },
    ],
    tags: ['explain', 'detail', 'necessary'],
  }),
  rule({
    id: 'discretion-family-factors',
    name: 'Guideline factors in family cases',
    category: 'discretion',
    explanation:
      'Results such as a change in interim parenting orders or a contested relocation. Complexity such as a client’s special needs, a self-employed payor or imputed income, allegations of sexual or serious physical abuse, or a Hague matter. Other factors such as disclosure, expert evidence, multiple parties, a well-funded litigant, or a negotiated settlement that reduced appearances.',
    sources: [
      { documentId: 'tariff', locator: 's. 2.9.6, pp. 75–76', pdfPage: 75, quote: 'Self-employed payor, imputing income for child /spousal support issues' },
      { documentId: 'discretion-guidelines', locator: '“Family Law (Support, Custody, Access)”', quote: 'Contested mobility application affecting where the child will primarily reside' },
    ],
    areas: ['family'],
    tags: ['guidelines', 'complexity', 'results'],
  }),
  rule({
    id: 'discretion-cyfsa-factors',
    name: 'Guideline factors in child protection cases',
    category: 'discretion',
    explanation:
      'Results such as no finding of need for protection, a successfully defended summary judgment motion, or a lesser protection order on status review. Complexity such as special needs, serious abuse allegations or Indigenous factors. Other factors such as disclosure, expert evidence, multiple children or parties, or a well-funded litigant (not a children’s aid society).',
    sources: [
      { documentId: 'tariff', locator: 's. 2.9.6, pp. 73–74', pdfPage: 73, quote: 'successfully defended and/or costs awarded' },
      { documentId: 'tariff', locator: 's. 2.9.6, p. 74', pdfPage: 74, quote: 'this does not include CAS' },
    ],
    areas: ['child-protection'],
    tags: ['guidelines', 'complexity', 'results', 'cyfsa'],
  }),
  rule({
    id: 'discretion-disclosure-detail',
    name: 'Describing disclosure in a discretion request',
    category: 'discretion',
    explanation: 'Avoid words like “voluminous.” Give the volume, the nature of the material, the difficulty in reviewing it, how it related to your preparation, and why it was relevant.',
    sources: [{ documentId: 'tariff', locator: 's. 2.9.6, pp. 75–76', pdfPage: 75, quote: 'Avoid use of cursory descriptors (e.g., voluminous) be specific.' }],
    areas: ['family', 'child-protection'],
    tags: ['disclosure', 'volume', 'pages'],
  }),
  rule({
    id: 'discretion-timing',
    name: 'When to ask for discretion',
    category: 'discretion',
    explanation: 'Ask when you submit the account it relates to, not in advance, and one account at a time. Each account needs its own request covering its own service period.',
    sources: [
      { documentId: 'discretion-page', locator: 'Opening section', quote: 'Please request discretionary increases as you require them, not in advance, and for only one account at a time.' },
      { documentId: 'tariff', locator: 's. 2.9.2, p. 68', pdfPage: 68, quote: 'A separate request is required for each account' },
    ],
    tags: ['in advance', 'account', 'separate'],
  }),
  rule({
    id: 'discretion-tick-box',
    name: 'Tick the discretion box on the online account',
    category: 'discretion',
    explanation: 'Attaching the form is not enough. Answer Yes to the question about requesting a discretionary increase, or LAO’s system pays the tariff only. Do not tick it when you are not asking.',
    sources: [{ documentId: 'family-tips', locator: '“When you bill for discretion”', quote: 'Check off Yes to “Are you requesting a discretionary increase?” when requesting discretion.' }],
    areas: ['family', 'child-protection'],
    tags: ['online', 'checkbox', 'form'],
  }),

  /* ------------------------------------------------------------- travel */
  rule({
    id: 'travel-authorization',
    name: 'Travel needs authorization in advance',
    category: 'travel',
    explanation: 'Travel time and travel disbursements in family matters need prior authorization on the certificate. LAO’s tips say not to bill travel to and from court without it.',
    sources: [
      { documentId: 'rules', locator: 'Sch. 2, s. 3(2), p. 78', pdfPage: 78, quote: 'Authorization in advance of the travel is required except for travel for any of the following' },
      { documentId: 'family-tips', locator: '“Dos and don’ts for dockets”, “Do not bill for”', quote: 'travel time to and from court unless you have travel authorization' },
    ],
    tags: ['travel', 'mileage', 'authorization'],
  }),
  rule({
    id: 'travel-distance',
    name: 'Minimum travel distance',
    category: 'travel',
    explanation: 'Travel is payable only when the trip is about 50 km or more, one way, from your regular place of business. Travel inside the Greater Toronto Area is not payable.',
    sources: [
      { documentId: 'rules', locator: 'Sch. 2, s. 3(1) and (4), pp. 78–79', pdfPage: 78, quote: 'travel time is payable for travel of more than 50 kilometres, one way' },
      { documentId: 'tariff', locator: 's. 5.1, p. 167', pdfPage: 167, quote: 'Travel can only be authorized if the distance to be traveled is 50 km or more one way from the lawyer’s office.' },
    ],
    status: 'needs-review',
    reviewNote: 'The Rules say “more than 50 kilometres.” The Handbook says “50 km or more.” It matters only for a trip of exactly 50 km. The Rules take precedence.',
    tags: ['50 km', 'gta', 'distance'],
  }),
  rule({
    id: 'travel-details',
    name: 'What a travel entry must show',
    category: 'travel',
    explanation: 'Every travel entry needs the date, the purpose and the destination. Travel receipts are required, except for mileage.',
    sources: [{ documentId: 'tariff', locator: 's. 5.1, p. 167', pdfPage: 167, quote: 'All accounts must include the date of travel, the purpose for the travel, and the destination.' }],
    tags: ['purpose', 'destination', 'receipts'],
  }),
  rule({
    id: 'travel-parking-tolls',
    name: 'Parking and Highway 407 tolls',
    category: 'travel',
    explanation: 'LAO does not reimburse parking or tolls. One exception appears in the Handbook: parking at a station or airport may be counted when comparing the cost of travel by bus, rail or air.',
    sources: [
      { documentId: 'tariff', locator: 's. 5.2.5, p. 173', pdfPage: 173, quote: 'Legal Aid does not reimburse the cost of parking.' },
      { documentId: 'tariff', locator: 's. 5.2.6, p. 173', pdfPage: 173, quote: 'Legal Aid does not reimburse the cost of tolls' },
    ],
    tags: ['parking', '407', 'toll'],
  }),
  rule({
    id: 'travel-rates',
    name: 'Mileage, meals and hotel limits',
    category: 'travel',
    explanation: 'With travel authorized: mileage at $0.40 per km in southern Ontario and $0.41 in northern Ontario, meals up to $50 a day when staying overnight for trial, and a standard room up to $150 a night.',
    sources: [
      { documentId: 'rules', locator: 'Sch. 2, s. 5, p. 79', pdfPage: 79, quote: 'mileage is paid at the rate of $0.40 per kilometre for travel in Southern Ontario and $0.41 for travel in Northern Ontario' },
      { documentId: 'tariff', locator: 's. 5.2.1 and 5.2.2, p. 170', pdfPage: 170, quote: 'The actual cost of meals up to a maximum of $50.00 per day' },
    ],
    appliesTo: 'Certificates with travel authorization',
    tags: ['mileage', 'meals', 'hotel'],
  }),

  /* ---------------------------------------------------------- deadlines */
  rule({
    id: 'deadline-billing',
    name: 'Billing deadlines: six months after each anniversary',
    category: 'deadlines',
    explanation:
      'All fees and disbursements from each 12-month period of a certificate must be billed within six months after that period’s anniversary of the issue date. Accounts received later are not eligible for payment unless LAO approves an extension. LAO prints the deadlines on each certificate’s cover page.',
    sources: [
      { documentId: 'rules', locator: 's. 64(4), pp. 42–43', pdfPage: 43, quote: 'no later than six months after the one-year anniversary date' },
      { documentId: 'deadlines-page', locator: 'Opening section', quote: 'Check the cover page of each certificate to review and record each billing deadline.' },
      { documentId: 'family-tips', locator: '“When you submit a bill for payment of tariff”', quote: 'Deadlines are annual, based on each anniversary date of the certificate issue date, plus six months.' },
    ],
    appliesTo: 'All certificates, from each certificate’s own issue date',
    tags: ['anniversary', 'eighteen months', 'interim account', 'final account'],
    params: { monthsAfterAnniversary: 6 },
  }),
  rule({
    id: 'deadline-late-account',
    name: 'Late accounts need an extension request',
    category: 'deadlines',
    explanation: 'A late account must come with a written request and an explanation. LAO may agree only where extenuating circumstances prevented it from being submitted on time. Its web page says inadvertence and administrative difficulty are not accepted.',
    sources: [
      { documentId: 'rules', locator: 's. 64(6) to (8), p. 43', pdfPage: 43, quote: 'an explanation for the failure to submit the account within the required time' },
      { documentId: 'deadlines-page', locator: '“Late accounts”', quote: 'Inadvertence or administrative difficulties are not accepted as the basis for discretion.' },
    ],
    tags: ['late', 'extension', 'extenuating'],
  }),
  rule({
    id: 'deadline-termination',
    name: 'Certificate termination at three years',
    category: 'deadlines',
    explanation: 'A certificate terminates three years after its issue date unless LAO approves a new date.',
    sources: [{ documentId: 'rules', locator: 's. 45(3), p. 31', pdfPage: 31, quote: 'The certificate terminates three years after the date on which it is issued' }],
    tags: ['termination', 'end date'],
  }),
  rule({
    id: 'deadline-extension-request',
    name: 'Report and extension request 60 days before termination',
    category: 'deadlines',
    explanation:
      'If the work will not be finished in time, report to LAO no later than 60 days before the termination date on the status of the case, the work left, unbilled work and estimated cost, and ask for an extension.',
    sources: [
      { documentId: 'rules', locator: 's. 45(4), p. 32', pdfPage: 32, quote: 'no later than 60 days before the termination date of the certificate' },
      { documentId: 'extension', locator: 'p. 1', pdfPage: 1, quote: 'comply with section 45(4) of the Legal Aid Services Rules' },
    ],
    appliesTo: 'Certificates more than two years old with work outstanding',
    tags: ['extension', 'report', '60 days'],
    params: { daysBefore: 60 },
  }),
  rule({
    id: 'deadline-acknowledge',
    name: 'Accept or decline a certificate within 30 days',
    category: 'deadlines',
    explanation: 'Tell the client and LAO whether you accept a certificate within 30 days after receiving it. Separately, a certificate nobody acknowledges expires 90 days after it was issued.',
    sources: [
      { documentId: 'rules', locator: 's. 48(2), p. 34', pdfPage: 34, quote: 'within 30 days after receiving the certificate' },
      { documentId: 'rules', locator: 's. 49(1), p. 34', pdfPage: 34, quote: 'A certificate expires 90 days after it is issued if no roster member or staff lawyer acknowledges the certificate within those 90 days.' },
    ],
    tags: ['acknowledge', 'expire', '90 days'],
    params: { days: 30, expiryDays: 90 },
  }),
  rule({
    id: 'deadline-travel-request',
    name: 'Travel request within 30 days of acknowledging',
    category: 'deadlines',
    explanation: 'Apply for travel no later than 30 days after acknowledging the certificate, or 30 days after a material change beyond your control makes travel necessary.',
    sources: [{ documentId: 'rules', locator: 's. 46(2), pp. 32–33', pdfPage: 32, quote: 'no later than 30 days after the acknowledging roster lawyer acknowledges the certificate' }],
    appliesTo: 'Certificates where travel is needed',
    tags: ['travel', '30 days'],
    params: { days: 30 },
  }),
  rule({
    id: 'deadline-client-copy',
    name: 'Copy of the account to the client within 14 days',
    category: 'deadlines',
    explanation: 'Give the client a copy of both the online account and the detailed account within 14 days after submitting it.',
    sources: [{ documentId: 'rules', locator: 's. 64(9), p. 43', pdfPage: 43, quote: 'within 14 days after submitting the account' }],
    tags: ['client', 'copy', '14 days'],
    params: { days: 14 },
  }),
  rule({
    id: 'deadline-retroactive-discretion',
    name: 'Retroactive discretion request within 60 days',
    category: 'deadlines',
    explanation: 'If you did not ask for discretion with the account, you can still ask within 60 days after the account is settled.',
    sources: [
      { documentId: 'rules', locator: 's. 70(2), p. 47', pdfPage: 47, quote: 'submit a request within 60 days after the settlement of the account' },
      { documentId: 'discretion-page', locator: '“Retroactive request for discretionary increase”', quote: 'You can retroactively request a discretionary increase on an account within 60 days' },
    ],
    tags: ['retroactive', 'discretion', '60 days'],
    params: { days: 60 },
  }),
  rule({
    id: 'deadline-discretion-review',
    name: 'Review of a discretion decision within 60 days',
    category: 'deadlines',
    explanation: 'Ask for a review of a discretion decision no later than 60 days after notice of it was delivered. The request must be in writing and set out the grounds.',
    sources: [
      { documentId: 'rules', locator: 's. 74(1)(b), p. 48', pdfPage: 48, quote: 'in the case of a review of a decision or determination under section 70, no later than 60 days' },
      { documentId: 'tariff', locator: 's. 2.10.2, p. 80', pdfPage: 80, quote: 'Failure to write within 60 days' },
    ],
    tags: ['review', 'discretion', 'grounds'],
    params: { days: 60 },
  }),
  rule({
    id: 'deadline-account-review',
    name: 'Review of a budget or account decision within 30 days',
    category: 'deadlines',
    explanation: 'Ask for a review of a case management budget amount (section 62) or a decision disallowing fees (section 67) no later than 30 days after notice of it was delivered. This is shorter than the 60 days for discretion.',
    sources: [{ documentId: 'rules', locator: 's. 74(1)(a), p. 48', pdfPage: 48, quote: 'under section 61, 62 or 67, no later than 30 days' }],
    tags: ['review', 'disallowed', 'budget', '30 days'],
    params: { days: 30 },
  }),
  rule({
    id: 'deadline-deemed-delivery',
    name: 'When an LAO notice counts as delivered',
    category: 'deadlines',
    explanation:
      'Review periods run from delivery of the notice. A notice posted to Legal Aid Online counts as delivered the day after LAO sends word of the posting. Email and fax count the day after they are sent, and mail on the seventh day after mailing, unless there is evidence otherwise.',
    sources: [
      { documentId: 'rules', locator: 's. 122(1) to (3), p. 74', pdfPage: 74, quote: 'is deemed to be delivered the day after notice of the posting is transmitted electronically' },
      { documentId: 'rules', locator: 's. 122(1), p. 74', pdfPage: 74, quote: 'to be delivered on the 7th day after it is mailed' },
    ],
    appliesTo: 'Notices from LAO',
    tags: ['delivery', 'notice', 'review', 'mail', 'portal'],
  }),
  rule({
    id: 'deadline-duty-counsel',
    name: 'Duty counsel accounts within 60 days',
    category: 'deadlines',
    explanation: 'Duty counsel accounts are due within 60 days after the services were provided. This is separate from certificate deadlines.',
    sources: [{ documentId: 'rules', locator: 's. 65(1), p. 43', pdfPage: 43, quote: 'no later than 60 days after the date on which the services were provided' }],
    appliesTo: 'Duty counsel services, not certificates',
    tags: ['duty counsel'],
  }),

  /* -------------------------------------------------------------- costs */
  rule({
    id: 'costs-belong-to-lao',
    name: 'Costs awarded belong to LAO',
    category: 'costs',
    explanation: 'Costs awarded to a legally aided client are LAO’s property, even above what LAO paid. Ask for the order to say so, take steps to protect LAO’s interest, and do not waive or settle costs without approval.',
    sources: [
      { documentId: 'tariff', locator: 's. 6.2.1, p. 178', pdfPage: 178, quote: 'Costs awarded to a legally aided client are the property of LAO and must be paid to the Corporation' },
      { documentId: 'tariff', locator: 's. 6.2.7, p. 181', pdfPage: 181, quote: 'If you fail to take steps to protect LAO’s interest in the costs awarded, your account may be reduced or disallowed.' },
    ],
    tags: ['costs order', 'assignment', 'fro'],
  }),
  rule({
    id: 'costs-private-retainer',
    name: 'No private retainer on the same matter',
    category: 'costs',
    explanation: 'While a certificate is active, a roster member may not take a private retainer from the client for that proceeding or a related one, or ask the client to pay for anything LAO did not.',
    sources: [
      { documentId: 'rules', locator: 's. 68(2), p. 46', pdfPage: 46, quote: 'A roster member shall not enter into a private retainer with a legally aided client in relation to a proceeding authorized under a certificate' },
    ],
    tags: ['private', 'retainer', 'top up'],
  }),
  rule({
    id: 'costs-disallowed-fees',
    name: 'When LAO may disallow fees',
    category: 'costs',
    explanation:
      'LAO may disallow fees for steps unreasonably taken or prolonged, work unlikely to advance the client’s interests, improper or unnecessary documents, or preparation that was unreasonable in nature, scope or time.',
    sources: [{ documentId: 'rules', locator: 's. 67(2), pp. 44–45', pdfPage: 44, quote: 'other preparation time by the roster member was unreasonable in its nature or scope or in the time spent' }],
    tags: ['disallow', 'unreasonable', 'preparation'],
  }),
];
