import type { DocumentKind } from '../domain/types';
import { MAX_ROWS, decodeText, extractCsv } from './csv';
import { extractDocx } from './docx';
import { DocumentError, type ExtractedDocument } from './types';
import { extractXlsx } from './xlsx';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const ACCEPTED = '.pdf,.docx,.csv,.xlsx,.txt,.tsv';

const startsWith = (bytes: Uint8Array, ...signature: number[]) => signature.every((b, i) => bytes[i] === b);

/** Identifies a file by its contents. Extensions are often wrong and never trusted. */
export function identify(bytes: Uint8Array, name: string): DocumentKind {
  if (bytes.length === 0) throw new DocumentError('This file is empty', 'It has no contents. Check that it finished saving, then try again.');
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  if (head.includes('%PDF-')) return 'pdf';
  if (startsWith(bytes, 0x50, 0x4b, 0x03, 0x04)) {
    const listing = new TextDecoder('latin1').decode(bytes);
    if (listing.includes('word/document')) return 'docx';
    if (listing.includes('xl/workbook')) return 'xlsx';
    throw new DocumentError('This type of file can’t be read', 'Upload a PDF, Word (.docx), Excel (.xlsx) or CSV file.');
  }
  if (startsWith(bytes, 0xd0, 0xcf, 0x11, 0xe0))
    throw new DocumentError(
      'This file is in an older Office format or is password-protected',
      'Open it in Word or Excel, remove any password, choose Save As, and pick .docx or .xlsx.',
    );
  if (startsWith(bytes, 0xff, 0xd8, 0xff) || startsWith(bytes, 0x89, 0x50, 0x4e, 0x47) || startsWith(bytes, 0x49, 0x49, 0x2a) || startsWith(bytes, 0x4d, 0x4d, 0x00))
    throw new DocumentError('This is a picture', 'Text inside pictures and scans can’t be read here. Export the log from your billing software instead.');
  const utf16 = startsWith(bytes, 0xff, 0xfe) || startsWith(bytes, 0xfe, 0xff);
  const isText = utf16 || !bytes.subarray(0, 8192).includes(0);
  if (isText && !/\.(rtf|html?|xml|json)$/i.test(name) && !head.startsWith('{\\rtf')) return 'csv';
  throw new DocumentError('This type of file can’t be read', 'Upload a PDF, Word (.docx), Excel (.xlsx) or CSV file.');
}

export async function extractDocument(bytes: Uint8Array, name: string): Promise<ExtractedDocument> {
  if (bytes.length > MAX_FILE_BYTES)
    throw new DocumentError('This file is too large', 'The limit is 25 MB. Export a shorter date range or split the file.');
  switch (identify(bytes, name)) {
    case 'pdf':
      return (await import('./pdf')).extractPdf(bytes);
    case 'docx':
      return extractDocx(bytes);
    case 'xlsx':
      return extractXlsx(bytes);
    default: {
      const doc = extractCsv(bytes);
      // A plain text file with no columns is read line by line, like a Word document.
      const columns = doc.grids[0]!.rows.reduce((n, r) => Math.max(n, r.cells.filter(Boolean).length), 0);
      const isProse = /\.txt$/i.test(name) && doc.grids[0]!.rows.filter((r) => r.cells.length === doc.grids[0]!.rows[0]?.cells.length).length < doc.grids[0]!.rows.length * 0.8;
      if (columns > 1 && !isProse) return doc;
      const lines = decodeText(bytes).split(/\r?\n/, MAX_ROWS).map((text, i) => ({ text: text.trim(), number: i + 1 })).filter((l) => l.text);
      return { ...doc, grids: [], lines };
    }
  }
}

/** SHA-256 of the file as received, shown so anyone can confirm the original was not altered. */
export async function fingerprint(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) return '';
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
