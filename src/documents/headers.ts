import { isDateCell, parseAmount, parseHours, parseTimeRange } from './values';

export type ColumnRole =
  | 'date'
  | 'description'
  | 'start'
  | 'end'
  | 'range'
  | 'hours'
  | 'timekeeper'
  | 'amount'
  | 'ignore';

export const ROLE_LABEL: Record<ColumnRole, string> = {
  date: 'Date',
  description: 'Description',
  start: 'Start time',
  end: 'End time',
  range: 'Start and end in one column',
  hours: 'Hours',
  timekeeper: 'Who did the work',
  amount: 'Dollar amount',
  ignore: 'Not used',
};

const HEADERS: [ColumnRole | 'time', RegExp][] = [
  ['date', /^(service |docket |entry |time entry |work |activity |transaction |tran )?date( (of (service|work)|worked|performed))?$|^dates?$|^day$/],
  [
    'description',
    /^(description|descriptions|details?|particulars|narrative|explanation|activity|activities|tasks?|services?|memo)( of (services?|work|activity|activities|tasks?))?( (provided|performed|rendered|details?|description|completed))?$|^work( (performed|done|completed|description))?$|^(service|task|activity|docket|entry|time entry|work) (description|desc|details?|notes?)$|^fees? ?\/ ?time$|^description of (the )?(activity|work|services?)( .*)?$|^desc\.?$/,
  ],
  ['start', /^(from|start|started|begin|began|time in|in)( time)?$|^time (from|started|start)$/],
  ['end', /^(to|end|ended|finish|finished|stop|time out|out)( time)?$|^time (to|ended|end)$/],
  ['range', /^times? of day$|^times$|^(from|start) ?(-|–|\/|to) ?(to|end|finish)$|^start (and|&) end( times?)?$/],
  ['hours', /^(actual |billable |billed |total |docketed )?(hours|hrs|hour|hr)( (billed|worked|docketed|spent|claimed))?$|^duration( \(.*\))?$|^time spent$|^(qty|quantity|units)$|^tenths$|^(hours|time) \((hours|hrs|decimal|tenths)\)$|^[a-z]{1,4} (hours|hrs)$/],
  ['time', /^time$/],
  [
    'timekeeper',
    /^(working |billing |responsible )?(lawyer|lwyr|solicitor|counsel|timekeeper|time keeper|tkpr|tmkpr|atty|initials?|by|who|staff|person|provider|performed by|done by|user|fee ?earner|lawyer\/clerk|service provider|attorney|professional|name)( ?(#|no|no\.|number|name|id|initials?))?$/,
  ],
  ['amount', /^(amount|amt|fees?|value|total|billed amount|cost|charge|extended|total fees?|amount billed|rev amt|to ?bill amt)( ?\(?(\$|cad)\)?)?$|^billable \(\$\)$/],
  ['ignore', /^(rate( \(\$\))?|hourly rate|phase( desc)?|position|firm|bill ?#|invoice( ?#)?|inv ?#|objections?|code|task code|activity code|type|category|matter|file|file no|file number|client|item|no|#|entry|entry ?#|entry no|hst|tax|notes?|remarks|comments?|status|billable)$/],
];

export function normalizeHeader(text: string): string {
  return text.toLowerCase().replace(/[:*]+$/g, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function headerRole(text: string): ColumnRole | 'time' | null {
  const value = normalizeHeader(text);
  if (!value || value.length > 40) return null;
  return HEADERS.find(([, pattern]) => pattern.test(value))?.[0] ?? null;
}

/** "JCS Hours", "FZ Hours": one hours column for each lawyer. Only one is filled in on any row. */
export const isPersonalHours = (text: string) => /^[a-z]{1,4} (hours|hrs)$/.test(normalizeHeader(text)) && !/^(rev|act|bill|std|tot) /.test(normalizeHeader(text));

/** How header-like a row is: the number of distinct working columns it names. */
export function headerScore(cells: string[]): number {
  const roles = new Set(cells.map(headerRole).filter((r) => r && r !== 'ignore'));
  const useful = roles.has('description') || (roles.has('date') && roles.size >= 2);
  return useful ? roles.size : 0;
}

const share = (values: string[], test: (v: string) => boolean) =>
  values.length ? values.filter(test).length / values.length : 0;

/** Guesses each column's meaning from its header, then from its contents. */
export function inferRoles(header: string[] | null, rows: string[][]): ColumnRole[] {
  const width = rows.reduce((n, r) => Math.max(n, r.length), header?.length ?? 0);
  const column = (i: number) => rows.map((r) => r[i] ?? '').filter(Boolean);
  const roles: (ColumnRole | null)[] = Array.from({ length: width }, () => null);
  const taken = new Set<ColumnRole>();
  const average = (i: number) => column(i).reduce((n, v) => n + v.length, 0) / (column(i).length || 1);
  // "Task" and "Narrative" can both name a description. The one that holds the sentences is it.
  const describing = header?.map((text, i) => (headerRole(text) === 'description' ? i : -1)).filter((i) => i >= 0) ?? [];
  const described = describing.sort((a, b) => average(b) - average(a))[0];
  const assign = (i: number, role: ColumnRole) => {
    if (role === 'description' && described !== undefined && describing.length > 1 && i !== described) return;
    if (role === 'hours' && taken.has(role) && header && isPersonalHours(header[i] ?? '') && header.some((h, n) => n < i && isPersonalHours(h))) {
      roles[i] = role;
      return;
    }
    if (role !== 'ignore' && taken.has(role)) return;
    roles[i] = role;
    taken.add(role);
  };

  const isRange = (v: string) => parseTimeRange(v).end !== null;
  const isClock = (v: string) => /\d[:h]\d{2}|\d\s*[ap]\.?m/i.test(v) && parseTimeRange(v).start !== null;

  header?.forEach((text, i) => {
    const role = headerRole(text);
    if (!role) return;
    if (role === 'time') {
      // "Time" can mean a duration or a time of day, so the contents decide.
      const values = column(i);
      if (share(values, isRange) > 0.5) assign(i, 'range');
      else if (share(values, (v) => parseHours(v).hours !== null && !/[ap]\.?m/i.test(v)) > 0.5) assign(i, 'hours');
      else if (share(values, isClock) > 0.5) assign(i, 'start');
    } else assign(i, role);
  });

  const open = () => roles.map((r, i) => (r === null ? i : -1)).filter((i) => i >= 0 && column(i).length > 0);
  if (!taken.has('date')) {
    const best = open().map((i) => ({ i, s: share(column(i), isDateCell) })).sort((a, b) => b.s - a.s)[0];
    if (best && best.s >= 0.5) assign(best.i, 'date');
  }
  if (!taken.has('range') && !taken.has('start')) {
    for (const i of open()) {
      if (share(column(i), isRange) > 0.6) assign(i, 'range');
    }
  }
  if (!taken.has('range')) {
    for (const i of open()) {
      if (share(column(i), isClock) > 0.6) assign(i, taken.has('start') ? 'end' : 'start');
    }
  }
  if (!taken.has('hours')) {
    const candidates = open()
      .map((i) => {
        const values = column(i);
        const small = share(values, (v) => {
          const { hours } = parseHours(v);
          return hours !== null && hours > 0 && hours <= 24;
        });
        const money = share(values, (v) => /\$|\.\d{2}$/.test(v));
        return { i, s: small - money * 0.4 };
      })
      .sort((a, b) => b.s - a.s);
    if (candidates[0] && candidates[0].s > 0.6) assign(candidates[0].i, 'hours');
  }
  if (!taken.has('description')) {
    const longest = (columns: number[]) =>
      columns.map((i) => ({ i, length: column(i).reduce((n, v) => n + v.length, 0) / column(i).length })).sort((a, b) => b.length - a.length)[0];
    const best = longest(open());
    if (best && best.length >= 6) assign(best.i, 'description');
    else {
      // "Item" or "Notes" is normally set aside, but not when it holds the only sentences in the table.
      const spare = longest(roles.map((r, i) => (r === 'ignore' ? i : -1)).filter((i) => i >= 0 && column(i).length > 0));
      if (spare && spare.length >= 12) assign(spare.i, 'description');
    }
  }
  if (!header) {
    for (const i of open()) {
      const values = column(i);
      if (!taken.has('timekeeper') && share(values, (v) => /^\d{4,8}$|^[A-Z]{2,4}$/.test(v)) > 0.7) assign(i, 'timekeeper');
      else if (!taken.has('amount') && share(values, (v) => parseAmount(v) !== null && /\.\d{2}$/.test(v)) > 0.7) assign(i, 'amount');
    }
  }
  return roles.map((r) => r ?? 'ignore');
}
