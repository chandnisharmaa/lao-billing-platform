/** Shared domain types. Dates are plain `YYYY-MM-DD` strings; times are 24-hour `HH:MM`. */

export type ISODate = string;
export type ClockTime = string;

/* ---------------------------------------------------------------- cases */

export type PracticeArea = 'family' | 'child-protection';

export const PRACTICE_AREA_LABEL: Record<PracticeArea, string> = {
  family: 'Family law',
  'child-protection': 'Child protection (CYFSA)',
};

export type TravelAuthorization = 'unknown' | 'authorized' | 'not-authorized';

export interface CaseRecord {
  id: string;
  /** The lawyer's own file reference. The interface asks that it not be a client name. */
  reference: string;
  area: PracticeArea;
  matterType: string;
  certificateNumber: string;
  issueDate: ISODate | null;
  effectiveDate: ISODate | null;
  acknowledgedDate: ISODate | null;
  /** Only when LAO has given notice of a different termination date. */
  extendedTerminationDate: ISODate | null;
  cancellationDate: ISODate | null;
  authorizedHours: number | null;
  hoursUsed: number | null;
  travel: TravelAuthorization;
  status: 'active' | 'closed';
  notes: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------------------------------------ work logs */

export interface EntryFields {
  date: ISODate | null;
  /** The date exactly as it appeared, kept so unreadable dates are visible. */
  dateText: string;
  start: ClockTime | null;
  end: ClockTime | null;
  hours: number | null;
  hoursText: string;
  timekeeper: string;
  description: string;
  amount: number | null;
  kind: 'service' | 'disbursement';
}

export interface EntrySource {
  page?: number;
  row?: number;
  text: string;
}

export interface LogEntry {
  id: string;
  position: number;
  source: EntrySource;
  /** What was read from the document. Never changed after import. */
  original: Readonly<EntryFields>;
  /** The working copy that suggestions and manual edits apply to. */
  current: EntryFields;
  note: string;
  /** Left out of the reviewed log on export. The original is still kept. */
  excluded: boolean;
}

export type DecisionKind = 'accepted' | 'declined' | 'overridden';

export interface Decision {
  kind: DecisionKind;
  note: string;
  at: string;
  /** What the flag said when it was decided. If its facts change, the flag opens again. */
  about: string;
}

export interface LogEvent {
  at: string;
  entryId: string | null;
  text: string;
}

export type DocumentKind = 'pdf' | 'docx' | 'csv' | 'xlsx';

export interface WorkLog {
  id: string;
  name: string;
  fileName: string;
  fileKind: DocumentKind;
  fileSize: number;
  sha256: string;
  hasOriginalFile: boolean;
  caseId: string | null;
  uploadedAt: string;
  entries: LogEntry[];
  warnings: string[];
  /** Keyed by finding key, see analysis/types. */
  decisions: Record<string, Decision>;
  sortByDate: boolean;
  note: string;
  status: 'awaiting' | 'in-review' | 'reviewed';
  reviewedAt: string | null;
  history: LogEvent[];
  isDemo: boolean;
}

/** The uploaded file exactly as received. */
export interface StoredFile {
  id: string;
  name: string;
  type: string;
  bytes: ArrayBuffer;
}

/* ------------------------------------------------------------ deadlines */

export type DeadlineOrigin = 'official' | 'manual';

export interface Deadline {
  id: string;
  caseId: string | null;
  title: string;
  date: ISODate;
  origin: DeadlineOrigin;
  /** Which official calculation produced it, and the rule it relies on. */
  officialKind?: string;
  ruleId?: string;
  basis: string;
  /** Official dates start unconfirmed: the lawyer checks them against the certificate. */
  confirmed: boolean;
  completedAt: string | null;
  reminderDays: number[];
  notes: string;
  isDemo: boolean;
  createdAt: string;
}

/* ------------------------------------------------------------- requests */

export type RequestRoute = 'authorization' | 'discretion' | 'case-management';

export interface WorkItem {
  id: string;
  task: string;
  hours: number | null;
  reason: string;
}

export interface FactorAnswer {
  factorId: string;
  detail: string;
}

export interface RequestAnswers {
  route: RequestRoute;
  area: PracticeArea;
  matterType: string;
  certificateNumber: string;
  authorizedHours: number | null;
  hoursUsed: number | null;
  hoursRequested: number | null;
  authorizationsSought: 'unanswered' | 'yes' | 'no';
  narrative: string;
  issues: string;
  factors: FactorAnswer[];
  otherComplexity: string;
  unforeseen: string;
  completed: WorkItem[];
  remaining: WorkItem[];
  courtAttendances: string;
  progress: string;
  whyInsufficient: string;
  whyNecessary: string;
  clientOfModestMeans: string;
}

export interface DraftSection {
  id: string;
  heading: string;
  body: string;
  reviewed: boolean;
  /** True once the lawyer has changed the generated text by hand. */
  edited: boolean;
}

export interface HoursRequest {
  id: string;
  title: string;
  caseId: string | null;
  logId: string | null;
  answers: RequestAnswers;
  sections: DraftSection[];
  /** Fingerprint of the answers the draft was generated from. */
  generatedFrom: string | null;
  approval: { name: string; at: string } | null;
  status: 'collecting' | 'drafting' | 'approved' | 'sent';
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------------------------- activity and settings */

export interface Activity {
  id: string;
  at: string;
  text: string;
  link: string | null;
  isDemo: boolean;
}

export interface Settings {
  keepOriginalFiles: boolean;
  defaultReminderDays: number[];
  /** Rules last checked longer ago than this are shown as due for a re-check. */
  ruleRecheckMonths: number;
}

export const DEFAULT_SETTINGS: Settings = {
  keepOriginalFiles: true,
  defaultReminderDays: [60, 30, 14, 3],
  ruleRecheckMonths: 6,
};
