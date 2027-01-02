import type { ExtractedDocument, GridRow } from './types';

/** Far more rows than a log of 5,000 entries needs, and few enough to handle without freezing. */
export const MAX_ROWS = 50_000;
export const TOO_MANY_ROWS = 'Only the first 50,000 rows of this file were read.';

export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Older billing software exports in the Windows character set.
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/** RFC 4180 parsing: quoted fields may hold delimiters, line breaks and doubled quotes. */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (ch === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (ch === delimiter) endCell();
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      endCell();
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    endCell();
    rows.push(row);
  }
  return rows;
}

/** Picks the delimiter that splits the most rows into the same number of columns. */
export function sniffDelimiter(text: string): string {
  const sample = text.slice(0, 20_000);
  let best = { delimiter: ',', score: 0 };
  for (const delimiter of [',', ';', '\t', '|']) {
    const widths = parseDelimited(sample, delimiter)
      .map((r) => r.length)
      .filter((n) => n > 1);
    const counts = new Map<number, number>();
    widths.forEach((n) => counts.set(n, (counts.get(n) ?? 0) + 1));
    const score = Math.max(0, ...[...counts].map(([width, count]) => count * Math.min(width, 8)));
    if (score > best.score) best = { delimiter, score };
  }
  return best.delimiter;
}

export function extractCsv(bytes: Uint8Array): ExtractedDocument {
  const text = decodeText(bytes).replace(/^\uFEFF/, '');
  const parsed = parseDelimited(text, sniffDelimiter(text));
  const rows: GridRow[] = parsed.slice(0, MAX_ROWS).map((cells, i) => ({ cells: cells.map(cleanCell), number: i + 1 }));
  return { kind: 'csv', grids: [{ label: 'File', rows }], lines: [], warnings: parsed.length > MAX_ROWS ? [TOO_MANY_ROWS] : [] };
}

const LIGATURES: Record<string, string> = { '\ufb00': 'ff', '\ufb01': 'fi', '\ufb02': 'fl', '\ufb03': 'ffi', '\ufb04': 'ffl', '\ufb05': 'st', '\ufb06': 'st' };

/** Tidies spacing and removes characters that can't be seen, which would otherwise spoil a number or a word. */
export function cleanCell(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufffd\ue000-\uf8ff]/g, '')
    .replace(/[\ufb00-\ufb06]/g, (c) => LIGATURES[c]!)
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
}
