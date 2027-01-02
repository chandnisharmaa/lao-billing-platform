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
  /** Looks like part of a page header or footer. */
  running?: boolean;
}

const DAMAGED = ['This PDF could not be opened', 'It may be damaged or incomplete. Open it in a PDF reader, save a new copy, and upload that.'] as const;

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
    throw new DocumentError(...DAMAGED);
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
  } catch (error) {
    // pdf.js opens a damaged file and only fails on reaching the damage.
    throw error instanceof DocumentError ? error : new DocumentError(...DAMAGED);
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
      'It holds pictures of pages, and Tenths can only read text. Export the log from your billing software as PDF, Word, CSV or Excel, or run text recognition (OCR) in your PDF software first and check the result.',
    );
  const warnings: string[] = [];
  if (empty.length)
    warnings.push(
      `${empty.length === 1 ? 'Page' : 'Pages'} ${empty.join(', ')} ${empty.length === 1 ? 'has' : 'have'} no readable text and may be scanned. Anything on ${empty.length === 1 ? 'it' : 'them'} is missing below.`,
    );
  const cleaned = markRunningHeads(pages.map(dropPageNumbers));
  const { grids, outside } = rebuildTables(cleaned);
  const textOf = (line: PdfLine, i: number): TextLine => ({ text: joinItems(line.items), page: line.page, number: i + 1 });
  return { kind: 'pdf', grids, lines: cleaned.flat().filter((l) => !l.running).map(textOf), outside: outside.filter((l) => holdsDate(l) && l.items.length > 1).map(textOf), warnings, pageCount: pages.length };
}

export function toLines(items: PdfItem[], page: number): PdfLine[] {
  const lines: PdfLine[] = [];
  for (const item of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.find((l) => Math.abs(l.y - item.y) <= Math.max(l.size, item.size) * 0.35);
    if (line) line.items.push(item);
    else lines.push({ page, y: item.y, size: item.size, items: [item] });
  }
  lines.forEach((l) => (l.items = joinKerned(l.items.sort((a, b) => a.x - b.x))));
  return lines.sort((a, b) => a.y - b.y);
}

/** Some writers print "T" and "imekeeper" as separate runs. Letters that touch belong together. */
function joinKerned(items: PdfItem[]): PdfItem[] {
  return items.reduce<PdfItem[]>((out, item) => {
    const last = out.at(-1);
    if (last && Math.abs(item.x - last.right) < item.size * 0.06 && /[A-Za-z]$/.test(last.text) && /^[a-z]/.test(item.text))
      out[out.length - 1] = { ...last, text: last.text + item.text, right: item.right };
    else if (last && item.x - last.right < item.size && /(^|\s)[A-Z][a-z]{2,8}\.? \d{1,2},\s*$/.test(last.text) && /^(19|20)\d\d\b/.test(item.text))
      // "April 10," and "2026 Meet with client": the year goes with its date.
      out[out.length - 1] = { ...last, text: `${last.text.trimEnd()} ${item.text}`, right: item.right };
    else out.push(item);
    return out;
  }, []);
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
    // A page number stands apart. "2025" close under a line is the end of a sentence.
    const beside = lines[i === 0 ? 1 : i - 1];
    if (/^\d+$/.test(text) && (text.length > 3 || (beside && Math.abs(line.y - beside.y) < line.size * 2))) return true;
    return !(/\bpage\s+\d+(\s*(of|\/)\s*\d+)?$/i.test(text) || /^\d+(\s*(of|\/)\s*\d+)?$/.test(text));
  });
}

/** The most lines a page header or footer is taken to have. */
const EDGE = 6;

/**
 * Marks page headers and footers: lines at the very top or bottom of a page that come back at the
 * same height on another page. A dated line with anything beside the date is never one,
 * because two pages can hold the same kind of entry in the same place.
 */
function markRunningHeads(pages: PdfLine[][]): PdfLine[][] {
  if (pages.length < 2) return pages;
  const seen = new Map<string, number>();
  const textOf = new Map<PdfLine, string>(pages.flat().map((l) => [l, joinItems(l.items)]));
  const keyOf = (l: PdfLine) => `${Math.round(l.y / 4)}|${textOf.get(l)!.replace(/\d+/g, '#').toLowerCase()}`;
  // Some files hold the same page twice. Its copies say nothing about headers and footers.
  const distinct: Set<string>[] = [];
  for (const lines of pages) {
    const keys = new Set(lines.map(keyOf));
    const copy = distinct.find((d) => keys.size >= 8 && [...keys].filter((k) => d.has(k)).length >= Math.max(keys.size, d.size) * 0.85);
    if (copy) continue;
    distinct.push(keys);
    keys.forEach((key) => seen.set(key, (seen.get(key) ?? 0) + 1));
  }
  return pages.map((lines) => {
    const headings = lines.filter((l) => headerScore(headingCells(l).map((i) => i.text)) > 0);
    const drops = (l: PdfLine) => {
      const text = textOf.get(l)!;
      if ((seen.get(keyOf(l)) ?? 0) < 2) return false;
      // A column heading, or a word stacked above one, is handled with its table.
      if (headings.some((h) => Math.abs(h.y - l.y) <= h.size * 3.2)) return false;
      const entry = holdsDate(l) && !/\bpage:?\s*\d/i.test(text) && !isDateCell(text);
      return !entry;
    };
    let top = 0;
    while (top < Math.min(EDGE, lines.length) && drops(lines[top]!)) top += 1;
    let bottom = lines.length;
    while (bottom > top && lines.length - bottom < EDGE && drops(lines[bottom - 1]!)) bottom -= 1;
    // Headers and footers stand apart. A line close to the text is the end of a sentence that two pages share.
    const close = (i: number) => lines[i]!.y - lines[i - 1]!.y <= Math.max(lines[i]!.size, lines[i - 1]!.size) * 2;
    while (top > 0 && top < bottom && close(top)) top -= 1;
    while (bottom < lines.length && bottom > top && close(bottom)) bottom += 1;
    return lines.map((line, i) => (i >= top && i < bottom ? line : { ...line, running: true }));
  });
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
      const spread = phrase.slice(1).some((w, i) => w.x - phrase[i]!.right > w.size * 0.75);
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

interface Heading {
  line: PdfLine;
  cells: PdfItem[];
  roles: (ColumnRole | 'time' | null)[];
  key: string;
}

/** Lines under one heading, kept by page because rows never run across a page edge unnoticed. */
interface Section {
  heading: Heading;
  pages: PdfLine[][];
  /** The pages above that open right under a heading, where no row can have run over from before. */
  fresh: Set<PdfLine[]>;
}

interface BuiltTable {
  labels: string[];
  page: number;
  rows: { cells: string[]; page: number }[];
}

/** A line that names at least two columns of a docket, and not much else. */
function readHeading(line: PdfLine): Heading | null {
  const cells = headingCells(line);
  if (cells.length < 2 || cells.some((c) => isDateCell(c.text))) return null;
  const roles = cells.map((c) => headerRole(c.text));
  if (headerScore(cells.map((c) => c.text)) < 2) return null;
  if (!roles.includes('date') && !roles.includes('hours') && !roles.includes('time')) return null;
  const length = (list: PdfItem[]) => list.reduce((n, c) => n + c.text.length, 0);
  // Ordinary sentences and form labels can hold the words "date" and "by" too.
  if (headerScore(cells.map((c) => c.text)) < 4 && length(cells.filter((_, i) => roles[i] !== null)) < length(cells) * 0.4) return null;
  // Columns stand apart. The words of a sentence do not.
  const apart = cells.slice(1).filter((c, i) => c.x - cells[i]!.right > c.size * 0.6).length;
  if (roles.includes(null) && apart < (cells.length - 1) / 2) return null;
  return { line, cells, roles, key: joinItems(line.items).toLowerCase() };
}

/**
 * A narrow column's heading is often stacked: "Time Entry" above "Date", beside a one-line
 * "Description". Words just above or below that sit over no other heading are read top to bottom.
 */
function stackHeading(heading: Heading, lines: PdfLine[], at: number, used: Set<PdfLine>): Heading {
  const near: PdfLine[] = [];
  for (const step of [-1, 1])
    for (let i = at + step; i >= 0 && i < lines.length; i += step) {
      const [line, last] = [lines[i]!, lines[i - step]!];
      if (Math.abs(line.y - last.y) > heading.line.size * 1.7 || Math.abs(line.y - heading.line.y) > heading.line.size * 3.2 || holdsDate(line) || line.items.some((c) => isHoursCell(c.text))) break;
      near.push(line);
    }
  const overlaps = (a: PdfItem, b: PdfItem) => Math.min(a.right, b.right) - Math.max(a.x, b.x) > 0;
  // "Entry #, Explanation, Type" under "Date, Fee / Time, Working Lawyer" is a second row of
  // headings, for entries that take two lines. Nothing in it finishes a heading above.
  const secondRow = near.findIndex((line) => {
    if (line.y < heading.line.y || line.items.length < 2 || !line.items.every((i) => headerRole(i.text) !== null)) return false;
    const pairs = line.items.flatMap((i) => heading.cells.filter((c) => overlaps(c, i)).map((c) => headerRole(`${c.text} ${i.text}`)));
    return pairs.length > 0 && pairs.every((role) => role === null);
  });
  if (secondRow >= 0) near.length = secondRow;
  if (!near.length) return heading;
  const stacks: PdfItem[][] = [];
  for (const item of near.sort((a, b) => a.y - b.y).flatMap((l) => l.items)) {
    const stack = stacks.find((s) => s.some((c) => overlaps(c, item)));
    if (stack) stack.push(item);
    else stacks.push([item]);
  }
  const cells = [...heading.cells];
  const roles = [...heading.roles];
  const consumed = new Set<PdfItem>();
  // Words over or under a known column first, so that "Work" has become "Work Date" before
  // "Work Performed" is looked at.
  const over = (stack: PdfItem[]) => cells.findIndex((c) => stack.some((i) => overlaps(c, i)));
  const ordered = [...stacks.filter((s) => over(s) >= 0), ...stacks.filter((s) => over(s) < 0)];
  for (const stack of ordered) {
    const at = over(stack);
    const beneath = cells.filter((c) => stack.some((i) => overlaps(c, i)));
    if (beneath.length > 1) {
      // "Date" and "of" over "Service" are the words of one heading.
      const parts = [...stack.filter((i) => i.y < heading.line.y), ...beneath, ...stack.filter((i) => i.y > heading.line.y)];
      const role = headerRole(parts.map((c) => c.text.trim()).join(' '));
      const close = beneath.slice(1).every((c, i) => c.x - beneath[i]!.right < c.size * 0.75);
      if (role === null || !close || roles.some((r, i) => r === role && !beneath.includes(cells[i]!))) continue;
      cells.splice(at, beneath.length, { ...beneath[0]!, text: parts.map((c) => c.text.trim()).join(' '), x: Math.min(...parts.map((p) => p.x)), right: Math.max(...parts.map((p) => p.right)) });
      roles.splice(at, beneath.length, role);
      stack.forEach((i) => consumed.add(i));
      continue;
    }
    // The first lines of the table may lie close enough below to look like part of the heading.
    const above = stack.filter((i) => i.y < heading.line.y);
    for (const used of [stack, above, stack.filter((i) => i.y > heading.line.y), above.slice(-1)]) {
      if (!used.length) continue;
      const parts = [...used, ...(at >= 0 ? [cells[at]!] : [])].sort((a, b) => a.y - b.y);
      const words = parts.map((c) => c.text.trim());
      const text = headerRole(words.join(' ')) === null && headerRole(words.join('')) !== null ? words.join('') : words.join(' ');
      const role = headerRole(text);
      // "Service" above "Date" is a date, whatever "Service" means alone.
      if (role === null || (at >= 0 && role === roles[at] && role !== 'hours') || (role !== 'ignore' && roles.some((r, i) => r === role && i !== at))) continue;
      const cell = { ...parts[0]!, text, x: Math.min(...parts.map((p) => p.x)), right: Math.max(...parts.map((p) => p.right)) };
      if (at >= 0) cells[at] = cell;
      else cells.push(cell);
      roles[at >= 0 ? at : cells.length - 1] = role;
      used.forEach((i) => consumed.add(i));
      break;
    }
  }
  if (!consumed.size) return heading;
  near.filter((l) => l.items.some((i) => consumed.has(i))).forEach((l) => used.add(l));
  const order = cells.map((_, i) => i).sort((a, b) => cells[a]!.x - cells[b]!.x);
  return { ...heading, cells: order.map((i) => cells[i]!), roles: order.map((i) => roles[i]!) };
}

/** "Review dates, hours and tasks" in the middle of a description names columns but is not a heading. */
function withinOneColumn(candidate: Heading, table: Heading): boolean {
  const column = (x: number) => table.cells.findLastIndex((c) => c.x <= x + 4);
  const first = column(candidate.cells[0]!.x);
  return first >= 0 && candidate.cells.every((c) => column(c.x) === first) && table.roles[first] !== 'date';
}

/**
 * With narrow columns, no single line may read as a heading: "Time", "Docket" on one, "Particulars"
 * on the next, "Spent", "Date" on the last. Lines close together are read column by column.
 */
function readSpreadHeading(lines: PdfLine[], at: number): { heading: Heading; lines: PdfLine[] } | null {
  let best: { heading: Heading; lines: PdfLine[]; score: number } | null = null;
  const group: PdfLine[] = [];
  for (let i = at; i < Math.min(at + 4, lines.length); i += 1) {
    const line = lines[i]!;
    if (i > at && line.y - lines[i - 1]!.y > line.size * 1.7) break;
    if (line.items.some((c) => /\d/.test(c.text) || c.text.length > 30)) break;
    group.push(line);
    if (group.length < 2) continue;
    const stacks: PdfItem[][] = [];
    for (const item of group.flatMap((l) => l.items)) {
      const stack = stacks.find((st) => st.some((c) => Math.min(c.right, item.right) - Math.max(c.x, item.x) > 0));
      if (stack) stack.push(item);
      else stacks.push([item]);
    }
    const cells = stacks
      .map((st): PdfItem => ({ ...st[0]!, text: st.map((c) => c.text.trim()).join(' '), x: Math.min(...st.map((c) => c.x)), right: Math.max(...st.map((c) => c.right)) }))
      .sort((a, b) => a.x - b.x);
    const roles = cells.map((c) => headerRole(c.text));
    const score = headerScore(cells.map((c) => c.text));
    if (score < 3 || roles.filter((r) => r !== null).length < cells.length * 0.7 || (!roles.includes('date') && !roles.includes('hours'))) continue;
    if (!best || score >= best.score)
      best = { heading: { line: group.at(-1)!, cells, roles, key: cells.map((c) => c.text).join(' ').toLowerCase() }, lines: [...group], score };
  }
  return best;
}

const sameLayout = (a: Heading, b: Heading) => a.key === b.key && a.cells.length === b.cells.length && a.cells.every((c, i) => Math.abs(c.x - b.cells[i]!.x) < 4);

/**
 * A PDF often holds more than a docket: a covering letter, claim forms, several lawyers' time in
 * turn. Every heading starts a table of its own with its own column positions, and a heading with
 * nothing dated under it, such as a fee summary's, starts none.
 */
export function rebuildTables(pages: PdfLine[][]): { grids: Grid[]; outside: PdfLine[] } {
  const sections: Section[] = [];
  const outside: PdfLine[] = [];
  for (const lines of pages) {
    sections.at(-1)?.pages.push([]);
    const used = new Set<PdfLine>();
    lines.forEach((line, at) => {
      if (used.has(line)) return;
      const current = sections.at(-1);
      if (line.running) {
        current?.pages.at(-1)!.push(line);
        return;
      }
      const plain = readHeading(line);
      // In a heading of several lines, the one that names the most columns leads the rest.
      const next = plain && lines[at + 1] && lines[at + 1]!.y - line.y < line.size * 1.7 ? readHeading(lines[at + 1]!) : null;
      if (plain && next && next.key !== plain.key && headerScore(next.cells.map((c) => c.text)) > headerScore(plain.cells.map((c) => c.text))) {
        (current ? current.pages.at(-1)! : outside).push(line);
        return;
      }
      let heading = plain && !(current && withinOneColumn(plain, current.heading)) ? stackHeading(plain, lines, at, used) : null;
      const spread = readSpreadHeading(lines, at);
      if (spread && headerScore(spread.heading.cells.map((c) => c.text)) > (heading ? headerScore(heading.cells.map((c) => c.text)) : 0)) {
        heading = spread.heading;
        spread.lines.forEach((l) => used.add(l));
      }
      const body: PdfLine[] = [];
      if (heading && current && sameLayout(current.heading, heading)) {
        current.pages.push(body);
        current.fresh.add(body);
      } else if (heading) sections.push({ heading, pages: [body], fresh: new Set([body]) });
      else if (current) current.pages.at(-1)!.push(line);
      else outside.push(line);
      if (heading && current) {
        // Words of this heading printed above its main line were read as part of the table before it.
        const before = current === sections.at(-1) ? current.pages.at(-2) : current.pages.at(-1);
        while (before?.length && used.has(before.at(-1)!)) before.pop();
      }
    });
  }
  const tables: BuiltTable[] = [];
  for (const section of sections) {
    if (hasEntries(section)) {
      const built = buildTable(section, outside);
      if (built) tables.push(built);
    } else outside.push(...section.pages.flat());
  }

  // The same table, continued on a page where its columns sit elsewhere, is one table to the reader.
  const merged = new Map<string, BuiltTable>();
  for (const table of tables) {
    const key = table.labels.join('|').toLowerCase();
    const known = merged.get(key);
    if (known) known.rows.push(...table.rows);
    else merged.set(key, table);
  }
  const grids = [...merged.values()].map((table, i): Grid => {
    const rows: GridRow[] = [{ cells: table.labels, page: table.page, number: 1 }];
    table.rows.forEach((r, n) => rows.push({ ...r, number: n + 2 }));
    return { label: merged.size > 1 ? `Table ${i + 1}` : 'Table', rows, wraps: true };
  });
  return { grids, outside };
}

const startsWithDate = (line: PdfLine) => matchDate(joinItems(line.items), { order: 'month-first', year: 2000 }) !== null;
/** A date cut short by a narrow column: "25/02/202" above "6". */
const BROKEN_DATE = /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{0,3}|\d{4}[/.-]\d{1,2}[/.-]\d?|\d{4}[/.-]\d{0,2})$/;
const holdsDate = (line: PdfLine) => startsWithDate(line) || line.items.some((i) => BROKEN_DATE.test(i.text.trim())) || line.items.some((i) => isDateCell(i.text)) || line.items.some((_, i) => i > 0 && matchDate(joinItems(line.items.slice(i)), { order: 'month-first', year: 2000 }) !== null);

function hasEntries(section: Section): boolean {
  return section.pages.some((lines) => lines.some((l) => holdsDate(l) && l.items.length > 1)) || (section.heading.roles.includes('hours') && !section.heading.roles.includes('date') && section.pages.flat().length > 0);
}

function buildTable({ heading, pages, fresh }: Section, outside: PdfLine[]): BuiltTable | null {
  const { roles } = heading;
  const dateAt = roles.indexOf('date');
  const wordsAt = roles.indexOf('description');
  const labels = heading.cells.map((c) => cleanCell(c.text));
  const split = pages.map((lines) => lines.map((line) => ({ ...line, items: splitAcrossColumns(line.items, heading.cells, roles) })));
  const columns = fitColumns(heading.cells, split.flat());
  // The words of a sentence stay together, even where the next column's space begins.
  const placed = (line: PdfLine): number[] => {
    const at: number[] = [];
    line.items.forEach((item, n) => {
      const i = columnFor(item, columns);
      const before = line.items[n - 1];
      const runsOn = before && at[n - 1] === wordsAt && i !== wordsAt && item.x - before.right < item.size * 0.75 && item.right < heading.cells[i]!.x && !plausible(roles[i]!, item.text);
      at.push(runsOn ? wordsAt : i);
    });
    return at;
  };
  const cellsOf = (line: PdfLine) => {
    const cells = columns.map(() => [] as PdfItem[]);
    placed(line).forEach((i, n) => cells[i]!.push(line.items[n]!));
    // An entry number beside the date is not part of it.
    const date = cells[dateAt]?.length ? cells[dateAt]!.find((i) => isDateCell(i.text)) : undefined;
    if (date && !isDateCell(joinItems(cells[dateAt]!))) cells[dateAt] = [date];
    return cells.map(joinItems);
  };

  // A heading may itself wrap: "Description" on one line, "of Services" on the next.
  const secondLine = split.find((lines) => lines.length)?.[0];
  let headerTail: string | null = null;
  let secondRoles: (ColumnRole | 'time' | null)[] = [];
  if (secondLine) {
    const cells = cellsOf(secondLine);
    const extended = cells.map((c, i) => (c ? headerRole(`${labels[i]} ${c}`) : null));
    if (cells.some(Boolean) && cells.every((c, i) => !c || (extended[i] !== null && extended[i] === (roles[i] ?? extended[i])))) {
      headerTail = cells.join('|').toLowerCase();
      cells.forEach((c, i) => c && (labels[i] = `${labels[i]} ${c}`));
    } else if (cells.filter(Boolean).length > 1 && cells.every((c) => !c || headerRole(c) !== null)) {
      // Each entry takes two lines, and the second has headings of its own.
      headerTail = cells.join('|').toLowerCase();
      secondRoles = cells.map((c) => (c ? headerRole(c) : null));
    }
  }

  const hoursAt = roles.indexOf('hours');
  const isAnchor = (cells: string[]) =>
    (dateAt >= 0 ? isDateCell(cells[dateAt]!) : cells.some(isDateCell)) || (hoursAt >= 0 && isHoursCell(cells[hoursAt]!));

  const bodies: BodyLine[][] = [];
  const opening = new Set<BodyLine>();
  for (const [at, lines] of split.entries()) {
    let body: BodyLine[] = [];
    lines.forEach((line, n) => {
      const cells = cellsOf(line);
      if (n === 0 && headerTail !== null && cells.join('|').toLowerCase() === headerTail) return;
      // A total stands alone, so the lines around it are grouped without it.
      if (cells.some((c) => TOTAL_ROW.test(c)) && !cells.some(isDateCell)) {
        bodies.push(body, [{ line, cells, anchor: true, left: null }]);
        body = [];
      } else body.push({ line, cells, anchor: isAnchor(cells), left: line.items.find((item) => columnFor(item, columns) === wordsAt)?.x ?? null });
    });
    bodies.push(body);
    const first = bodies.slice(-3).flat().find((b) => b.line === lines[0] || b.line === lines[1]);
    if (first && fresh.has(pages[at]!)) opening.add(first);
  }
  const dated = (b: BodyLine) => dateAt >= 0 && isDateCell(b.cells[dateAt]!);
  const anchors = bodies.flat().filter((b) => b.anchor && !b.cells.some((c) => TOTAL_ROW.test(c)));
  // Where every entry carries its date, a later page with figures but no dates is another document.
  const alwaysDated = anchors.filter(dated).length >= Math.max(3, anchors.length * 0.6);
  const firstPage = split.find((l) => l.length)?.[0]?.page;
  const pagesWithDates = new Set(bodies.flat().filter(dated).map((b) => b.line.page));
  // Wrapped lines of a description share a left edge. Other text that happens to lie in the column doesn't.
  const edges = leftEdges(bodies.flat().filter((b) => !b.line.running));
  // Two pages can open with the same last words of an entry. Those sit exactly where descriptions do.
  const continuing = (b: BodyLine) => wordsAt >= 0 && b.cells.every((c, i) => (i === wordsAt) === (c !== '')) && edges.some((x) => Math.abs(x - b.left!) < 1);
  const kept = bodies
    .map((body) => body.filter((b) => !b.line.running || continuing(b)))
    .map((body) => {
      // "Summary of fees", standing apart below the last dated entry, opens something else.
      const last = body.map(dated).lastIndexOf(true);
      const label = (b: BodyLine, i: number) => i > last && !b.anchor && b.left === null && b.line.y - body[i - 1]!.line.y > b.line.size * 2;
      const end = alwaysDated && last >= 0 ? body.findIndex(label) : -1;
      if (end < 0) return body;
      outside.push(...body.slice(end).map((b) => b.line));
      return body.slice(0, end);
    })
    .map((body, i) => {
      const isTotal = (b: BodyLine[] | undefined) => b?.length === 1 && b[0]!.cells.some((c) => TOTAL_ROW.test(c));
      const afterTotal = bodies.slice(0, i).some((b) => isTotal(b) && b[0]!.line.page === body[0]?.line.page);
      const laterPage = body.length > 0 && body[0]!.line.page !== firstPage && !pagesWithDates.has(body[0]!.line.page);
      const foreign = alwaysDated && !isTotal(body) && (afterTotal || laterPage) && body.some((b) => b.anchor) && !body.some(dated);
      if (!foreign) return trimBody(body, wordsAt, outside, opening.has(body[0]!), edges);
      outside.push(...body.map((b) => b.line));
      return [];
    })
    .filter((b) => b.length);
  const firsts = new Set(kept.map((body) => body[0]!));
  const blocks: BodyLine[][] = [];
  for (const block of groupRows(kept, opening).flatMap((b) => splitDated(b, dated))) {
    // What a page opens with, when it has no date or hours, is the end of the last row on the page before.
    const over = firsts.has(block[0]!) && !opening.has(block[0]!) && !block.some((b) => b.anchor);
    const last = blocks.at(-1);
    if (over && last && last[0]!.line.page === block[0]!.line.page - 1 && !last.some((b) => b.cells.some((c) => TOTAL_ROW.test(c)))) last.push(...block);
    else blocks.push(block);
  }
  const rows = blocks.map((block) => ({
    cells: columns.map((_, i) => {
      // "Type" printed under "Working Lawyer" is not part of the lawyer's name.
      const parts = block.filter((b) => b.anchor || i === wordsAt || secondRoles[i] !== 'ignore').map((b) => b.cells[i]!);
      const joined = joinWrapped(parts);
      // Reference numbers and remarks are sometimes printed under a date or a figure.
      const fits = (text: string) => plausible(roles[i]!, text);
      if (!roles[i] || roles[i] === 'description' || fits(joined)) return joined;
      // A date in a narrow column may itself be broken: "2026-05-" above "28".
      const closed = parts.join('');
      return fits(closed) ? closed : (parts.find(fits) ?? joined);
    }),
    page: block[0]!.line.page,
  }));
  return rows.length ? { labels, page: heading.line.page, rows } : null;
}

/** The left edges that descriptions keep to, from the lines that lie between two entries. */
function leftEdges(lines: BodyLine[]): number[] {
  const counts = new Map<number, number>();
  const note = (b: BodyLine, weight: number) => b.left !== null && counts.set(Math.round(b.left), (counts.get(Math.round(b.left)) ?? 0) + weight);
  lines.forEach((b, i) => (b.anchor ? note(b, 1) : i > 0 && lines.slice(i, i + 12).some((l) => l.anchor && l.line.page === b.line.page) && note(b, 1)));
  const most = Math.max(0, ...counts.values());
  return [...counts].filter(([, n]) => n >= Math.max(1, most * 0.1)).map(([x]) => x);
}

/**
 * Cuts away what follows the last entry on a page, such as a fee summary or the next letter. The
 * rest of a long description is kept: it sits in the description column, close under its entry.
 */
function trimBody(body: BodyLine[], wordsAt: number, outside: PdfLine[], opening: boolean, edges: number[]): BodyLine[] {
  const aligned = (b: BodyLine) => b.left === null || edges.length === 0 || edges.some((x) => Math.abs(x - b.left!) < b.line.size * 0.6);
  const last = body.map((b) => b.anchor).lastIndexOf(true);
  const continues = (b: BodyLine) => wordsAt >= 0 && b.cells[wordsAt] !== '' && b.cells.every((c, i) => i === wordsAt || !c);
  if (last < 0) {
    const until = body.findIndex((b) => !continues(b) || !aligned(b) || headingCells(b.line).filter((c) => headerRole(c.text) !== null).length > 1);
    const kept = body.slice(0, Math.min(until < 0 ? body.length : until, 12));
    outside.push(...body.slice(kept.length).map((b) => b.line));
    return kept;
  }
  // What is left of a stacked heading holds no words of an entry.
  // Nor does a client's name printed across the columns before the first entry.
  const from = wordsAt < 0 ? 0 : body.findIndex((b) => b.anchor || (opening ? continues(b) : b.cells[wordsAt] !== '' && aligned(b)));
  let end = last + 1;
  const close = (i: number) => body[i]!.line.y - body[i - 1]!.line.y <= Math.max(body[i]!.line.size, body[i - 1]!.line.size) * 2.2;
  while (end < body.length && close(end) && (wordsAt < 0 || (body[end]!.cells[wordsAt] !== '' && aligned(body[end]!)))) end += 1;
  outside.push(...body.slice(0, from).map((b) => b.line), ...body.slice(end).map((b) => b.line));
  return body.slice(from, end);
}

const isHoursCell = (text: string) => {
  const { hours } = parseHours(text);
  return hours !== null && hours >= 0 && hours <= 24;
};

/** Two dates are two entries, however close together they were printed. */
function splitDated(block: BodyLine[], dated: (b: BodyLine) => boolean): BodyLine[][] {
  if (block.filter(dated).length < 2) return [block];
  const rows: BodyLine[][] = [];
  let seen = false;
  for (const line of block) {
    if (!rows.length || (dated(line) && seen)) rows.push([line]);
    else rows.at(-1)!.push(line);
    seen ||= dated(line);
  }
  return rows;
}

/** Long words that dockets are full of. A column too narrow for one breaks it with no hyphen. */
const LONG_WORDS = new Set(
  ('accommodation accompanying accountant acknowledgement acknowledgment adjournment administrative affidavit alternative apportionment appointment arrangement arrangements ' +
    'authorization calculations certificate clarification commissioned commissioning communication communications conference confidential confirmation consideration consultation ' +
    'correspondence corresponding cross-examination decision-making declaration disbursement disbursements disclosure discussion discussions documentation documents equalization ' +
    'examination guidelines identification immigration independent information instructions interpretation interpreter interrogatories investigation jurisdiction maintenance mediation ' +
    'memorandum modification negotiation negotiations notification obligations outstanding parenting participation particulars preliminary preparation preparing proceeding proceedings ' +
    'production professional psychological questioning recommendation recommendations reconsideration registration representation representations responding restraining retroactive ' +
    'scheduling separation settlement statement submission submissions subpoena subsequent substantive supervision supplementary supporting telephone termination transcript ' +
    'translation transportation undertaking undertakings variation visitation worksheet').split(' '),
);

/**
 * Joins the lines of a wrapped cell. A word broken at its own hyphen is closed up again, and so is
 * a long word that was cut in two, when the pieces make a word that is known.
 */
function joinWrapped(parts: string[]): string {
  return parts.filter(Boolean).reduce((text, part) => {
    if (!text) return part;
    if ((/\p{L}-$/u.test(text) && /^\p{L}/u.test(part)) || /^[;,.:)]/.test(part)) return text + part;
    const [head, tail] = [/[A-Za-z-]+$/.exec(text)?.[0] ?? '', /^[a-z-]+/.exec(part)?.[0] ?? ''];
    const cut = head.length >= 4 && tail && !LONG_WORDS.has(head.toLowerCase()) && LONG_WORDS.has((head + tail).toLowerCase());
    return cut ? text + part : `${text} ${part}`;
  }, '');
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
  const dates = header[roles.indexOf('date')];
  while (queue.length) {
    const item = queue.shift()!;
    const cut = (dates && cutAtDate(item, dates)) ?? findCut(item, header, roles);
    if (!cut) out.push(item);
    else {
      out.push({ ...item, text: item.text.slice(0, cut.at), right: cut.x - item.size * 0.25 });
      queue.unshift({ ...item, text: item.text.slice(cut.at + 1), x: cut.x });
    }
  }
  return out;
}

/** "3/21/2018 Confer regarding" and "12 5/10/2017": a date is cut free of what it was run into. */
function cutAtDate(item: PdfItem, column: PdfItem): { at: number; x: number } | null {
  if (!/\d.* /.test(item.text) || item.x > column.right + item.size * 2 || item.right < column.x) return null;
  const numbered = /^\s*\d{1,4} +(?=\S)/.exec(item.text);
  const text = item.text;
  const at = numbered && !matchDate(text, ANY_DATE) && matchDate(text.slice(numbered[0].length), ANY_DATE) ? numbered[0].length - 1 : dateLength(text);
  if (at === null || at >= text.trimEnd().length || text[at] !== ' ') return null;
  const total = [...text].reduce((n, ch) => n + widthOf(ch), 0);
  const before = [...text.slice(0, at + 1)].reduce((n, ch) => n + widthOf(ch), 0);
  return { at, x: item.x + (before / total) * (item.right - item.x) };
}

const ANY_DATE = { order: 'month-first', year: 2000 } as const;
function dateLength(text: string): number | null {
  const lead = text.length - text.trimStart().length;
  const match = matchDate(text, ANY_DATE);
  return match ? lead + match.text.length : null;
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
function fitColumns(header: PdfItem[], lines: PdfLine[]): Column[] {
  const columns = header.map((c) => ({ x: c.x, right: c.right }));
  for (const line of lines) {
    if (line.items.length < 2) continue;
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
  /** Where its words begin in the description column. */
  left: number | null;
}

/**
 * Joins the lines of one table row. Cells may be aligned to the top, middle or bottom of a row,
 * and the space between rows can be barely larger than the space between lines. Each spacing
 * found in the table is tried, and the one that leaves one dated line in each group wins. Where
 * spacing settles nothing, the position of the dated lines on each page decides.
 */
function groupRows(bodies: BodyLine[][], opening: Set<BodyLine>): BodyLine[][] {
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
  let best: { limit: number; score: number; ratio: number; blocks: BodyLine[][] } | null = null;
  for (let i = 1; i < gaps.length; i += 1) {
    if (gaps[i]! - gaps[i - 1]! < 0.25) continue;
    const limit = (gaps[i]! + gaps[i - 1]!) / 2;
    // The end of a row that ran over from the page before has no date of its own, and needs none.
    const over = new Set(dated.filter((body) => !opening.has(body[0]!)).map((body) => body[0]!));
    const blocks = groupBy((body, n) => gap(body, n) > limit, dated).filter((block) => !(over.has(block[0]!) && !block.some((b) => b.anchor)));
    const single = blocks.filter((block) => block.filter((b) => b.anchor).length === 1).length;
    const score = single / Math.max(blocks.length, anchors);
    const ratio = gaps[i]! / Math.max(gaps[i - 1]!, 0.1);
    // Of two spacings that work equally well, the wider step is the real one.
    if (!best || score > best.score || (score === best.score && ratio > best.ratio)) best = { limit, score, ratio, blocks };
  }
  const byAnchor = () => groupBy((body, i) => body[i]!.anchor);
  const opened = dated.filter((body) => opening.has(body[0]!));
  const opensLate = opened.filter((body) => body.length > 1 && !body[0]!.anchor).length;
  const endsLate = dated.filter((body) => body.length > 1 && !body.at(-1)!.anchor).length;
  // A plain difference in spacing outweighs a few lines that fit no row, such as a fee summary below.
  if (best && (best.score >= 0.85 || (best.ratio >= 1.4 && best.score >= 0.6))) {
    // When nearly every row opens with its date, the date is the surer sign of a new row.
    const wrapped = best.blocks.filter((block) => block.length > 1 && block.some((b) => b.anchor));
    const opensWithDate = wrapped.filter((block) => block[0]!.anchor).length;
    if (wrapped.length && opensWithDate >= wrapped.length * 0.7) return byAnchor();
    // Rows that seem to end with their date can't be right if pages start with one and run on past the last.
    const closesWithDate = wrapped.filter((block) => block.at(-1)!.anchor).length;
    if (opensLate === 0 && best.ratio < 1.25 && endsLate > 0 && closesWithDate >= wrapped.length * 0.7) return byAnchor();
    // Nor is a hair's breadth of extra space a reason to doubt a page that starts with a date.
    if (opensLate === 0 && best.ratio < 1.05) return byAnchor();
    const { limit } = best;
    return groupBy((body, i) => gap(body, i) > limit);
  }
  // The line under the heading is the best witness: nothing can have run over from a page before it.
  if (opensLate <= opened.length * 0.3) return byAnchor();
  if (endsLate <= dated.length * 0.25) return groupBy((body, i) => body[i - 1]!.anchor);
  return bodies.flatMap(centred);
}

/** Rows whose date sits level with the middle of a wrapped description reach as far below it as above. */
function centred(body: BodyLine[]): BodyLine[][] {
  const rows: BodyLine[][] = [];
  let from = 0;
  while (from < body.length) {
    const at = body.findIndex((b, i) => i >= from && b.anchor);
    if (at < 0) {
      rows.push(body.slice(from));
      break;
    }
    const reach = body[at]!.line.y - body[from]!.line.y;
    let to = at + 1;
    while (to < body.length && !body[to]!.anchor && body[to]!.line.y - body[at]!.line.y <= reach + body[at]!.line.size * 0.5) to += 1;
    rows.push(body.slice(from, to));
    from = to;
  }
  return rows;
}
