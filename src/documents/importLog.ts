import type { StoredFile, WorkLog } from '../domain/types';
import type { Reading } from './entries';
import type { ExtractedDocument } from './types';

export interface ImportDetails {
  id: string;
  name: string;
  file: { name: string; type: string; bytes: Uint8Array };
  sha256: string;
  caseId: string | null;
  keepOriginal: boolean;
  isDemo?: boolean;
  now?: Date;
}

/** Freezes what was read as the original and gives each entry a separate working copy. */
export function createWorkLog(doc: ExtractedDocument, reading: Reading, details: ImportDetails): { log: WorkLog; stored: StoredFile | null } {
  const at = (details.now ?? new Date()).toISOString();
  const warnings = [...doc.warnings];
  if (reading.setAside.length)
    warnings.push(`${reading.setAside.length} ${reading.setAside.length === 1 ? 'row was' : 'rows were'} set aside during import because ${reading.setAside.length === 1 ? 'it was not an entry' : 'they were not entries'}.`);
  if (reading.assumedAfternoon)
    warnings.push(`${reading.assumedAfternoon} ${reading.assumedAfternoon === 1 ? 'entry gives' : 'entries give'} a time with no a.m. or p.m. It was read as the afternoon.`);
  if (reading.truncated) warnings.push('Only the first 5,000 entries were read.');
  const log: WorkLog = {
    id: details.id,
    name: details.name.trim() || details.file.name,
    fileName: details.file.name,
    fileKind: doc.kind,
    fileSize: details.file.bytes.length,
    sha256: details.sha256,
    hasOriginalFile: details.keepOriginal,
    caseId: details.caseId,
    uploadedAt: at,
    entries: reading.entries.map((e, i) => ({
      id: `${details.id}:${i + 1}`,
      position: i + 1,
      source: { text: e.text, row: e.row, ...(e.page ? { page: e.page } : {}) },
      original: Object.freeze({ ...e.fields }),
      current: { ...e.fields },
      note: '',
      excluded: false,
    })),
    warnings,
    decisions: {},
    sortByDate: false,
    note: '',
    status: 'awaiting',
    reviewedAt: null,
    history: [{ at, entryId: null, text: `Read ${reading.entries.length} entries from ${details.file.name}` }],
    isDemo: details.isDemo ?? false,
  };
  const stored = details.keepOriginal
    ? { id: details.id, name: details.file.name, type: details.file.type, bytes: details.file.bytes.slice().buffer as ArrayBuffer }
    : null;
  return { log, stored };
}
