import type { PDFDocumentProxy } from 'pdfjs-dist';
import { cleanCell } from './csv';
import { headerRole, headerScore, type ColumnRole } from './headers';
import { DocumentError, type ExtractedDocument, type Grid, type GridRow, type TextLine } from './types';
import { TOTAL_ROW, isDateCell, matchDate, parseAmount, parseHours, parseTimeRange } from './values';

const MAX_PAGES = 400;

export interface PdfItem {
  text: string;
  x: number;
  right: number;
  /** Distance from the top of the page to the baseline. */
  y: number;
  size: number;
}

export interface PdfLine {
  page: number;
  y: number;
  size: number;
  items: PdfItem[];
}

/** pdf.js is large, so it is loaded only when a PDF is opened. */
export async function loadPdf(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
  }
  try {
    // pdf.js takes ownership of the buffer, so it gets a copy and the original stays intact.
    return await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true, verbosity: 0 }).promise;
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'PasswordException')
      throw new DocumentError('This PDF is password-protected', 'Save a copy without the password, then upload that copy.');
    throw new DocumentError('This PDF could not be opened', 'It may be damaged or incomplete. Open it in a PDF reader, save a new copy, and upload that.');
  }
}

export async function extractPdf(bytes: Uint8Array): Promise<ExtractedDocument> {
  const pdf = await loadPdf(bytes);
  try {
    if (pdf.numPages > MAX_PAGES)
      throw new DocumentError('This PDF is too long', `It has ${pdf.numPages} pages. Split it into files of ${MAX_PAGES} pages or fewer.`);
    const pages: PdfLine[][] = [];
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: PdfItem[] = [];
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]) as [number, number];
        const size = Math.hypot(item.transform[2], item.transform[3]) || item.height || 10;
        items.push({ text: item.str, x, right: x + item.width, y, size });
      }
      pages.push(toLines(items, n));
      page.cleanup();
    }
    return assemble(pages);
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export function assemble(pages: PdfLine[][]): ExtractedDocument {
  const textLength = pages.map((lines) => lines.reduce((n, l) => n + l.items.reduce((m, i) => m + i.text.trim().length, 0), 0));
  const empty = textLength.map((n, i) => (n < 5 ? i + 1 : 0)).filter(Boolean);
  if (textLength.reduce((a, b) => a + b, 0) < 15 * pages.length)
    throw new DocumentError(
      'This PDF is a scan',
      'It holds pictures of pages rather than text, and this tool does not read pictures. Export the log from your billing software as PDF, Word, CSV or Excel, or run text recognition (OCR) in your PDF software first and check the result.',
    );
  const warnings: string[] = [];
  if (empty.length)
    warnings.push(
      `${empty.length === 1 ? 'Page' : 'Pages'} ${empty.join(', ')} ${empty.length === 1 ? 'has' : 'have'} no readable text and may be scanned. Anything on ${empty.length === 1 ? 'it' : 'them'} is missing below.`,
    );
  const cleaned = dropRunningHeads(pages.map(dropPageNumbers));
  const table = rebuildTable(cleaned);
  const lines: TextLine[] = cleaned.flat().map((line, i) => ({ text: joinItems(line.items), page: line.page, number: i + 1 }));
  return { kind: 'pdf', grids: table ? [table] : [], lines, warnings, pageCount: pages.length };
}

export function toLines(items: PdfItem[], page: number): PdfLine[] {
  const lines: PdfLine[] = [];
  for (const item of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.find((l) => Math.abs(l.y - item.y) <= Math.max(l.size, item.size) * 0.35);
    if (line) line.items.push(item);
    else lines.push({ page, y: item.y, size: item.size, items: [item] });
  }
  lines.forEach((l) => l.items.sort((a, b) => a.x - b.x));
  return lines.sort((a, b) => a.y - b.y);
}

export function joinItems(items: PdfItem[]): string {
  let text = '';
  let right: number | null = null;
  for (const item of items) {
    if (right !== null && item.x - right > item.size * 0.12 && !text.endsWith(' ')) text += ' ';
    text += item.text;
    right = item.right;
  }
  return cleanCell(text);
}

/** Drops "Page 3 of 6" and lone page numbers from the first and last lines of a page. */
function dropPageNumbers(lines: PdfLine[]): PdfLine[] {
  return lines.filter((line, i) => {
    if (i > 1 && i < lines.length - 2) return true;
    const text = joinItems(line.items);
    return !(/\bpage\s+\d+(\s*(of|\/)\s*\d+)?$/i.test(text) || /^\d+(\s*(of|\/)\s*\d+)?$/.test(text));
  });
}

/** Drops lines that repeat at the same height on several pages, such as "Page 2 of 6". */
function dropRunningHeads(pages: PdfLine[][]): PdfLine[][] {
  if (pages.length < 2) return pages;
  const seen = new Map<string, Set<number>>();
  const keyOf = (l: PdfLine) => `${Math.round(l.y / 4)}|${joinItems(l.items).replace(/\d+/g, '#').toLowerCase()}`;
  pages.flat().forEach((l) => {
    const key = keyOf(l);
    if (!seen.has(key)) seen.set(key, new Set());
    seen.get(key)!.add(l.page);
  });
  return pages.map((lines) =>
    lines.filter((l) => {
      const text = joinItems(l.items);

      const repeated = seen.get(keyOf(l))!.size >= 2;
      // A repeated column heading is handled with the table. Dated lines are always entries.
      return !repeated || headerScore(headingCells(l).map((i) => i.text)) > 0 || matchDate(text, { order: 'month-first', year: 2000 }) !== null;
    }),
  );
}

interface Column {
  x: number;
  right: number;
}

/** Splits a run into words, placing each by the relative widths of its letters. */
function words(item: PdfItem): PdfItem[] {
  const total = [...item.text].reduce((n, ch) => n + widthOf(ch), 0) || 1;
  const scale = (item.right - item.x) / total;
  const out: PdfItem[] = [];
  let x = item.x;
  let start = x;
  let text = '';
  const push = () => {
    if (text) out.push({ ...item, text, x: start, right: x });
    text = '';
  };
  for (const ch of item.text) {
    if (/\s/.test(ch)) push();
    else if (!text) start = x;
    if (!/\s/.test(ch)) text += ch;
    x += widthOf(ch) * scale;
  }
  push();
  return out;
}

/**
 * Reads a line as column headings. The file's own runs are no guide ("Hrs Fee" may be one run,
 * "Time of day" three), so the words are divided into the fewest phrases that name columns.
 */
function headingCells(line: PdfLine): PdfItem[] {
  const list = line.items.flatMap(words);
  if (list.length === 0 || list.length > 30) return [];
  const best: { score: number; from: number; known: boolean }[] = [{ score: 0, from: -1, known: true }];
  for (let end = 1; end <= list.length; end += 1) {
    best[end] = { score: -Infinity, from: end - 1, known: false };
    for (let start = end - 1; start >= Math.max(0, end - 5); start -= 1) {
      const phrase = list.slice(start, end);
      const spread = phrase.slice(1).some((w, i) => w.x - phrase[i]!.right > w.size * 1.1);
      if (spread) break;
      const known = headerRole(phrase.map((w) => w.text).join(' ')) !== null;
      const score = best[start]!.score + (known ? phrase.length * 10 : 0) - 1;
      if (score > best[end]!.score) best[end] = { score, from: start, known };
    }
  }
  const cells: PdfItem[] = [];
  for (let end = list.length; end > 0; end = best[end]!.from) {
    const phrase = list.slice(best[end]!.from, end);
    cells.unshift({ ...phrase[0]!, text: phrase.map((w) => w.text).join(' '), right: phrase[phrase.length - 1]!.right });
  }
  return cells;
}

export function rebuildTable(pages: PdfLine[][]): Grid | null {
  const all = pages.flat();
  let header: { line: PdfLine; cells: PdfItem[]; score: number } | null = null;
  for (const line of all) {
    const cells = headingCells(line);
    const score = headerScore(cells.map((c) => c.text));
    if (score >= 2 && (!header || score > header.score)) header = { line, cells, score };
  }
  if (!header) return null;

  const labels = header.cells.map((c) => cleanCell(c.text));
  const headerKey = joinItems(header.line.items).toLowerCase();
  const isHeader = (line: PdfLine) => joinItems(line.items).toLowerCase() === headerKey;
  const roles = labels.map((l) => headerRole(l));
  const split = pages.map((lines) =>
    lines.map((line) => (isHeader(line) ? line : { ...line, items: splitAcrossColumns(line.items, header.cells, roles) })),
  );
  const columns = fitColumns(header.cells, split.flat(), isHeader);
  const cellsOf = (line: PdfLine) => {
    const cells = columns.map(() => [] as PdfItem[]);
    line.items.forEach((item) => cells[columnFor(item, columns)]!.push(item));
    return cells.map(joinItems);
  };

  // A heading may itself wrap: "Description" on one line, "of Services" on the next.
  const secondLine = split.flat()[split.flat().findIndex(isHeader) + 1];
  let headerTail: string | null = null;
  if (secondLine) {
    const cells = cellsOf(secondLine);
    const extended = cells.map((c, i) => (c ? headerRole(`${labels[i]} ${c}`) : null));
    if (cells.some(Boolean) && cells.every((c, i) => !c || (extended[i] !== null && extended[i] === (roles[i] ?? extended[i])))) {
      headerTail = cells.join('|').toLowerCase();
      cells.forEach((c, i) => c && (labels[i] = `${labels[i]} ${c}`));
    }
  }

  const dateAt = roles.indexOf('date');
  const hoursAt = roles.indexOf('hours');
  const isAnchor = (cells: string[]) =>
    (dateAt >= 0 ? isDateCell(cells[dateAt]!) : cells.some(isDateCell)) || (hoursAt >= 0 && isHoursCell(cells[hoursAt]!));

  const rows: GridRow[] = [{ cells: labels, page: header.line.page, number: 1 }];
  const bodies: BodyLine[][] = [];
  let started = false;
  for (const lines of split) {
    let body: BodyLine[] = [];
    let afterHeader = false;
    for (const line of lines) {
      if (isHeader(line)) {
        // Anything above the first heading is a title block, not entries.
        if (!started) body = [];
        started = true;
        afterHeader = true;
        continue;
      }
      if (!started) continue;
      const cells = cellsOf(line);
      if (afterHeader && headerTail !== null && cells.join('|').toLowerCase() === headerTail) continue;
      afterHeader = false;
      // A total stands alone, so the lines around it are grouped without it.
      if (cells.some((c) => TOTAL_ROW.test(c)) && !cells.some(isDateCell)) {
        bodies.push(body, [{ line, cells, anchor: true }]);
        body = [];
      } else body.push({ line, cells, anchor: isAnchor(cells) });
    }
    bodies.push(body);
  }
  for (const block of groupRows(bodies.filter((b) => b.length))) {
    rows.push({ cells: columns.map((_, i) => joinWrapped(block.map((b) => b.cells[i]!))), page: block[0]!.line.page, number: rows.length + 1 });
  }
  return rows.length > 1 ? { label: 'Table', rows, wraps: true } : null;
}

const isHoursCell = (text: string) => {
  const { hours } = parseHours(text);
  return hours !== null && hours >= 0 && hours <= 24;
};

/** Joins the lines of a wrapped cell. A word broken at its own hyphen is closed up again. */
function joinWrapped(parts: string[]): string {
  return parts
    .filter(Boolean)
    .reduce((text, part) => (!text ? part : /[a-z]-$/i.test(text) && /^[a-z]/.test(part) ? text + part : `${text} ${part}`), '');
}

/* Relative letter widths of a typical sans-serif face, enough to place a space within a run. */
const WIDTHS: [RegExp, number][] = [
  [/[ijl'|]/, 222], [/[ ftI.,:;/!()\[\]\-]/, 290], [/r/, 333], [/[csvxyzkJ]/, 500], [/[mM%@]/, 840], [/[wW]/, 800], [/[A-Z&]/, 690],
];
const widthOf = (ch: string) => WIDTHS.find(([p]) => p.test(ch))?.[1] ?? 556;

function plausible(role: ColumnRole | 'time' | null, text: string): boolean {
  switch (role) {
    case 'date':
      return isDateCell(text);
    case 'hours':
      return isHoursCell(text);
    case 'start':
    case 'end':
    case 'range':
    case 'time':
      return parseTimeRange(text).start !== null && text.length < 30;
    case 'amount':
      return parseAmount(text) !== null;
    default:
      return false;
  }
}

/**
 * PDF writers can run neighbouring cells together ("1.2 Meet with client"). When a run crosses
 * into the next column, it is cut at the space nearest that column's edge, but only if at least
 * one side then reads as the date, time, hours or amount its column calls for.
 */
function splitAcrossColumns(items: PdfItem[], header: PdfItem[], roles: (ColumnRole | 'time' | null)[]): PdfItem[] {
  const out: PdfItem[] = [];
  const queue = [...items];
  while (queue.length) {
    const item = queue.shift()!;
    const cut = findCut(item, header, roles);
    if (!cut) out.push(item);
    else {
      out.push({ ...item, text: item.text.slice(0, cut.at), right: cut.x - item.size * 0.25 });
      queue.unshift({ ...item, text: item.text.slice(cut.at + 1), x: cut.x });
    }
  }
  return out;
}

function findCut(item: PdfItem, header: PdfItem[], roles: (ColumnRole | 'time' | null)[]): { at: number; x: number } | null {
  if (!item.text.includes(' ')) return null;
  const total = [...item.text].reduce((n, ch) => n + widthOf(ch), 0);
  const scale = (item.right - item.x) / total;
  for (let c = 1; c < header.length; c += 1) {
    const edge = header[c]!.x;
    if (item.x > edge - 2 || item.right < edge + 2) continue;
    let run = 0;
    let best: { at: number; x: number; distance: number } | null = null;
    [...item.text].forEach((ch, i) => {
      run += widthOf(ch);
      const x = item.x + run * scale;
      const distance = Math.abs(x - edge);
      if (ch === ' ' && i > 0 && distance < item.size * 1.6 && (!best || distance < best.distance)) best = { at: i, x, distance };
    });
    const cut = best as { at: number; x: number } | null;
    if (!cut) continue;
    const left = item.text.slice(0, cut.at).trim();
    const right = item.text.slice(cut.at + 1).trim();
    if (left && right && (plausible(roles[c - 1]!, left) || plausible(roles[c]!, right))) return cut;
  }
  return null;
}

/** Widens each heading to the text beneath it, so right-aligned numbers land in their column. */
function fitColumns(header: PdfItem[], lines: PdfLine[], isHeader: (line: PdfLine) => boolean): Column[] {
  const columns = header.map((c) => ({ x: c.x, right: c.right }));
  for (const line of lines) {
    if (line.items.length < 2 || isHeader(line)) continue;
    for (const part of line.items) {
      const touching = header.map((c, i) => ({ i, overlap: Math.min(c.right, part.right) - Math.max(c.x, part.x) })).filter((o) => o.overlap > 0);
      if (touching.length !== 1) continue;
      const { i } = touching[0]!;
      const column = columns[i]!;
      const next = header[i + 1];
      const previous = header[i - 1];
      column.x = Math.min(column.x, previous ? Math.max(part.x, previous.right) : part.x);
      column.right = Math.max(column.right, next ? Math.min(part.right, next.x) : part.right);
    }
  }
  return columns;
}

function columnFor(item: PdfItem, columns: Column[]): number {
  let best = { i: 0, overlap: -Infinity };
  columns.forEach((c, i) => {
    const overlap = Math.min(c.right, item.right) - Math.max(c.x, item.x);
    if (overlap > best.overlap) best = { i, overlap };
  });
  if (best.overlap > 0) return best.i;
  // No contact with any column: use the last one that begins to the left of the text.
  const left = columns.map((c, i) => ({ c, i })).filter(({ c }) => c.x <= item.x + 2);
  return left.length ? left[left.length - 1]!.i : 0;
}

interface BodyLine {
  line: PdfLine;
  cells: string[];
  /** Carries its row's date or hours. */
  anchor: boolean;
}

/**
 * Joins the lines of one table row. Cells may be aligned to the top, middle or bottom of a row,
 * and the space between rows can be barely larger than the space between lines. Each spacing
 * found in the document is tried, and the one that leaves one dated line in each group wins. If
 * none does, a new row starts at every dated line, which is right for the usual top alignment.
 */
function groupRows(bodies: BodyLine[][]): BodyLine[][] {
  const gap = (body: BodyLine[], i: number) => body[i]!.line.y - body[i - 1]!.line.y;
  // Pages with no dated line, such as a contact list, say nothing about how entries are spaced.
  const dated = bodies.filter((body) => body.some((b) => b.anchor));
  const groupBy = (startsRow: (body: BodyLine[], i: number) => boolean, from = bodies) =>
    from.flatMap((body) => {
      const blocks: BodyLine[][] = [];
      body.forEach((line, i) => (i === 0 || startsRow(body, i) ? blocks.push([line]) : blocks[blocks.length - 1]!.push(line)));
      return blocks;
    });
  const gaps = dated.flatMap((body) => body.slice(1).map((_, i) => gap(body, i + 1))).sort((a, b) => a - b);
  const anchors = dated.flat().filter((b) => b.anchor).length;
  let best: { limit: number; score: number } | null = null;
  for (let i = 1; i < gaps.length; i += 1) {
    if (gaps[i]! - gaps[i - 1]! < 0.25) continue;
    const limit = (gaps[i]! + gaps[i - 1]!) / 2;
    const blocks = groupBy((body, n) => gap(body, n) > limit, dated);
    const single = blocks.filter((block) => block.filter((b) => b.anchor).length === 1).length;
    const score = single / Math.max(blocks.length, anchors);
    if (!best || score > best.score) best = { limit, score };
  }
  const limit = best && best.score >= 0.85 ? best.limit : null;
  return groupBy((body, i) => (limit === null ? body[i]!.anchor : gap(body, i) > limit));
}
