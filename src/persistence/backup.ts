import { blankCase } from '../cases/cases';
import { parseISO } from '../deadlines/dates';
import {
  DEFAULT_SETTINGS,
  type CaseRecord,
  type Deadline,
  type EntryFields,
  type HoursRequest,
  type LogEntry,
  type Settings,
  type StoredFile,
  type WorkLog,
} from '../domain/types';
import { blankAnswers } from '../requests/requests';
import type { Rule, RuleEdit } from '../rules/types';
import type { AppState } from './store';

/**
 * Backup files are plain JSON on the lawyer's own computer. A restored file is treated as
 * untrusted: every field is checked for type, unknown fields are dropped, and a record that
 * does not make sense is skipped and counted.
 */
export const FORMAT = 'tenths-backup';
/** Backups made while the product was called Owed still restore. */
const EARLIER_FORMATS = ['owed-backup'];
export const VERSION = 1;

export interface BackupData {
  cases: CaseRecord[];
  logs: WorkLog[];
  requests: HoursRequest[];
  deadlines: Deadline[];
  ruleEdits: RuleEdit[];
  settings: Settings | null;
  files: StoredFile[];
}

export interface RestoreResult {
  data: BackupData;
  skipped: number;
}

export class BackupError extends Error {}

/* -------------------------------------------------------------- writing */

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

function fromBase64(text: string): ArrayBuffer {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}

export function writeBackup(state: AppState, files: StoredFile[], now = new Date()): string {
  const { cases, logs, requests, deadlines, ruleEdits, settings } = state;
  return JSON.stringify({
    format: FORMAT,
    version: VERSION,
    exportedAt: now.toISOString(),
    cases,
    logs,
    requests,
    deadlines,
    ruleEdits,
    settings,
    files: files.map((f) => ({ id: f.id, name: f.name, type: f.type, base64: toBase64(f.bytes) })),
  });
}

/* -------------------------------------------------------------- reading */

type Raw = Record<string, unknown>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const numberOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const bool = (v: unknown): boolean => v === true;
const dateOrNull = (v: unknown): string | null => (typeof v === 'string' && parseISO(v) ? v : null);
const clock = (v: unknown): string | null => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);
const stamp = (v: unknown): string => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : new Date().toISOString());
const stampOrNull = (v: unknown): string | null => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);
const id = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 && v.length < 200 ? v : null);
function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}
const AREAS = ['family', 'child-protection'] as const;
const days = (v: unknown): number[] => list(v).filter((n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 730).slice(0, 8);

function readCase(raw: Raw): CaseRecord | null {
  const key = id(raw.id);
  const reference = text(raw.reference).trim();
  if (!key || !reference) return null;
  return {
    ...blankCase(key),
    reference,
    area: oneOf(raw.area, AREAS, 'family'),
    matterType: text(raw.matterType),
    certificateNumber: text(raw.certificateNumber),
    issueDate: dateOrNull(raw.issueDate),
    effectiveDate: dateOrNull(raw.effectiveDate),
    acknowledgedDate: dateOrNull(raw.acknowledgedDate),
    extendedTerminationDate: dateOrNull(raw.extendedTerminationDate),
    cancellationDate: dateOrNull(raw.cancellationDate),
    authorizedHours: numberOrNull(raw.authorizedHours),
    hoursUsed: numberOrNull(raw.hoursUsed),
    travel: oneOf(raw.travel, ['unknown', 'authorized', 'not-authorized'], 'unknown'),
    status: oneOf(raw.status, ['active', 'closed'], 'active'),
    notes: text(raw.notes),
    isDemo: bool(raw.isDemo),
    createdAt: stamp(raw.createdAt),
    updatedAt: stamp(raw.updatedAt),
  };
}

function readFields(v: unknown): EntryFields {
  const raw = isRecord(v) ? v : {};
  return {
    date: dateOrNull(raw.date),
    dateText: text(raw.dateText),
    start: clock(raw.start),
    end: clock(raw.end),
    hours: numberOrNull(raw.hours),
    hoursText: text(raw.hoursText),
    timekeeper: text(raw.timekeeper),
    description: text(raw.description),
    amount: numberOrNull(raw.amount),
    kind: oneOf(raw.kind, ['service', 'disbursement'], 'service'),
  };
}

function readLog(raw: Raw): WorkLog | null {
  const key = id(raw.id);
  if (!key || !Array.isArray(raw.entries)) return null;
  const entries = raw.entries.filter(isRecord).map((e, i): LogEntry => {
    const source = isRecord(e.source) ? e.source : {};
    const page = numberOrNull(source.page);
    const row = numberOrNull(source.row);
    return {
      id: id(e.id) ?? `${key}:${i + 1}`,
      position: numberOrNull(e.position) ?? i + 1,
      source: { text: text(source.text), ...(page ? { page } : {}), ...(row ? { row } : {}) },
      original: Object.freeze(readFields(e.original)),
      current: readFields(e.current),
      note: text(e.note),
      excluded: bool(e.excluded),
    };
  });
  const decisions: WorkLog['decisions'] = {};
  for (const [name, d] of Object.entries(isRecord(raw.decisions) ? raw.decisions : {}))
    if (isRecord(d)) decisions[name] = { kind: oneOf(d.kind, ['accepted', 'declined', 'overridden'], 'declined'), note: text(d.note), at: stamp(d.at), about: text(d.about) };
  return {
    id: key,
    name: text(raw.name, 'Restored log'),
    fileName: text(raw.fileName),
    fileKind: oneOf(raw.fileKind, ['pdf', 'docx', 'csv', 'xlsx'], 'csv'),
    fileSize: numberOrNull(raw.fileSize) ?? 0,
    sha256: /^[0-9a-f]{64}$/.test(text(raw.sha256)) ? text(raw.sha256) : '',
    hasOriginalFile: bool(raw.hasOriginalFile),
    caseId: id(raw.caseId),
    uploadedAt: stamp(raw.uploadedAt),
    entries,
    warnings: list(raw.warnings).filter((w): w is string => typeof w === 'string'),
    decisions,
    sortByDate: bool(raw.sortByDate),
    note: text(raw.note),
    status: oneOf(raw.status, ['awaiting', 'in-review', 'reviewed'], 'awaiting'),
    reviewedAt: stampOrNull(raw.reviewedAt),
    history: list(raw.history).filter(isRecord).map((h) => ({ at: stamp(h.at), entryId: id(h.entryId), text: text(h.text) })),
    isDemo: bool(raw.isDemo),
  };
}

function readRequest(raw: Raw): HoursRequest | null {
  const key = id(raw.id);
  if (!key || !isRecord(raw.answers)) return null;
  const a = raw.answers;
  const items = (v: unknown) => list(v).filter(isRecord).map((i, n) => ({ id: id(i.id) ?? `item-${n}`, task: text(i.task), hours: numberOrNull(i.hours), reason: text(i.reason) }));
  const answers: HoursRequest['answers'] = { ...blankAnswers() };
  for (const field of Object.keys(answers) as (keyof typeof answers)[]) if (typeof answers[field] === 'string' && typeof a[field] === 'string') (answers as unknown as Raw)[field] = a[field];
  Object.assign(answers, {
    route: oneOf(a.route, ['authorization', 'discretion', 'case-management'], 'authorization'),
    area: oneOf(a.area, AREAS, 'family'),
    authorizationsSought: oneOf(a.authorizationsSought, ['unanswered', 'yes', 'no'], 'unanswered'),
    authorizedHours: numberOrNull(a.authorizedHours),
    hoursUsed: numberOrNull(a.hoursUsed),
    hoursRequested: numberOrNull(a.hoursRequested),
    factors: list(a.factors).filter(isRecord).map((f) => ({ factorId: text(f.factorId), detail: text(f.detail) })),
    completed: items(a.completed),
    remaining: items(a.remaining),
  });
  const approval = isRecord(raw.approval) && text(raw.approval.name) ? { name: text(raw.approval.name), at: stamp(raw.approval.at) } : null;
  const status = oneOf(raw.status, ['collecting', 'drafting', 'approved', 'sent'], 'drafting');
  return {
    id: key,
    title: text(raw.title, 'Restored request'),
    caseId: id(raw.caseId),
    logId: id(raw.logId),
    answers,
    sections: list(raw.sections).filter(isRecord).map((s, n) => ({ id: id(s.id) ?? `section-${n}`, heading: text(s.heading), body: text(s.body), reviewed: bool(s.reviewed), edited: bool(s.edited) })),
    generatedFrom: typeof raw.generatedFrom === 'string' ? raw.generatedFrom : null,
    approval,
    status: !approval && (status === 'approved' || status === 'sent') ? 'drafting' : status,
    isDemo: bool(raw.isDemo),
    createdAt: stamp(raw.createdAt),
    updatedAt: stamp(raw.updatedAt),
  };
}

function readDeadline(raw: Raw): Deadline | null {
  const key = id(raw.id);
  const date = dateOrNull(raw.date);
  if (!key || !date || !text(raw.title).trim()) return null;
  return {
    id: key,
    caseId: id(raw.caseId),
    title: text(raw.title),
    date,
    origin: oneOf(raw.origin, ['official', 'manual'], 'manual'),
    ...(typeof raw.officialKind === 'string' ? { officialKind: raw.officialKind } : {}),
    ...(typeof raw.ruleId === 'string' ? { ruleId: raw.ruleId } : {}),
    basis: text(raw.basis),
    confirmed: bool(raw.confirmed),
    completedAt: stampOrNull(raw.completedAt),
    reminderDays: days(raw.reminderDays),
    notes: text(raw.notes),
    isDemo: bool(raw.isDemo),
    createdAt: stamp(raw.createdAt),
  };
}

const CATEGORIES = ['dockets', 'tariff', 'family', 'child-protection', 'authorizations', 'discretion', 'disbursements', 'travel', 'deadlines', 'costs', 'manuals'] as const;

function readRuleEdit(raw: Raw): RuleEdit | null {
  const key = id(raw.id);
  if (!key || !isRecord(raw.rule)) return null;
  const r = raw.rule;
  const kind = oneOf(raw.kind, ['override', 'custom'], 'override');
  const rule: Partial<Rule> = {};
  for (const field of ['name', 'explanation', 'appliesTo', 'reviewNote'] as const) if (typeof r[field] === 'string') rule[field] = r[field];
  if (r.category !== undefined) rule.category = oneOf(r.category, CATEGORIES, 'dockets');
  if (r.status !== undefined) rule.status = oneOf(r.status, ['verified', 'needs-review'], 'needs-review');
  if ('lastVerified' in r) rule.lastVerified = dateOrNull(r.lastVerified);
  if (Array.isArray(r.areas)) rule.areas = r.areas.filter((a): a is 'all' => ['all', ...AREAS].includes(a as never));
  if (Array.isArray(r.tags)) rule.tags = r.tags.filter((t): t is string => typeof t === 'string');
  if (Array.isArray(r.sources))
    rule.sources = r.sources.filter(isRecord).map((s) => ({
      documentId: text(s.documentId, 'custom'),
      locator: text(s.locator),
      ...(typeof s.title === 'string' ? { title: s.title } : {}),
      ...(typeof s.url === 'string' ? { url: s.url } : {}),
      ...(typeof s.quote === 'string' ? { quote: s.quote } : {}),
      ...(numberOrNull(s.pdfPage) ? { pdfPage: numberOrNull(s.pdfPage)! } : {}),
    }));
  if (isRecord(r.params)) rule.params = Object.fromEntries(Object.entries(r.params).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1])));
  if (kind === 'custom') {
    if (!rule.name) return null;
    Object.assign(rule, { explanation: '', category: 'dockets', areas: ['all'], appliesTo: '', status: 'needs-review', lastVerified: null, tags: [], sources: [], ...rule });
  }
  return { id: key, kind, rule, active: raw.active !== false, updatedAt: stamp(raw.updatedAt) };
}

function readSettings(v: unknown): Settings | null {
  if (!isRecord(v)) return null;
  const months = numberOrNull(v.ruleRecheckMonths);
  return {
    keepOriginalFiles: v.keepOriginalFiles !== false,
    defaultReminderDays: Array.isArray(v.defaultReminderDays) ? days(v.defaultReminderDays) : DEFAULT_SETTINGS.defaultReminderDays,
    ruleRecheckMonths: months && months >= 1 && months <= 24 ? Math.round(months) : DEFAULT_SETTINGS.ruleRecheckMonths,
  };
}

export function readBackup(json: string): RestoreResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new BackupError('This file isn’t a Tenths backup.');
  }
  if (!isRecord(raw) || ![FORMAT, ...EARLIER_FORMATS].includes(String(raw.format))) throw new BackupError('This file isn’t a Tenths backup.');
  if (typeof raw.version !== 'number' || raw.version > VERSION) throw new BackupError('This backup was made by a newer version of Tenths. Reload the page and try again.');
  let skipped = 0;
  const each = <T>(v: unknown, read: (r: Raw) => T | null): T[] =>
    list(v).flatMap((item) => {
      const record = isRecord(item) ? read(item) : null;
      if (!record) skipped += 1;
      return record ? [record] : [];
    });
  const files = each(raw.files, (f): StoredFile | null => {
    const key = id(f.id);
    if (!key || typeof f.base64 !== 'string') return null;
    try {
      return { id: key, name: text(f.name, 'file'), type: text(f.type), bytes: fromBase64(f.base64) };
    } catch {
      return null;
    }
  });
  const present = new Set(files.map((f) => f.id));
  const data: BackupData = {
    cases: each(raw.cases, readCase),
    // A log whose original was not in the backup says so, instead of promising a file it lacks.
    logs: each(raw.logs, readLog).map((l) => ({ ...l, hasOriginalFile: l.hasOriginalFile && present.has(l.id) })),
    requests: each(raw.requests, readRequest),
    deadlines: each(raw.deadlines, readDeadline),
    ruleEdits: each(raw.ruleEdits, readRuleEdit),
    settings: readSettings(raw.settings),
    files,
  };
  return { data, skipped };
}
