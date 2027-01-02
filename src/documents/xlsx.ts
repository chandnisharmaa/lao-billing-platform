import { MAX_ROWS, TOO_MANY_ROWS, cleanCell } from './csv';
import type { ExtractedDocument, Grid, GridRow } from './types';
import { DocumentError } from './types';
import { attr, childrenNamed, descendants, parseXml, readZip } from './zip';

type NumberStyle = 'plain' | 'date' | 'time' | 'datetime' | 'duration';

const BUILT_IN: Record<number, NumberStyle> = {
  14: 'date', 15: 'date', 16: 'date', 17: 'date', 18: 'time', 19: 'time', 20: 'time', 21: 'time', 22: 'datetime',
  45: 'duration', 46: 'duration', 47: 'duration',
};

export function classifyFormat(code: string): NumberStyle {
  const bare = code.replace(/"[^"]*"/g, '').replace(/\\./g, '').split(';')[0]!.toLowerCase();
  if (/\[h+\]|\[m+\]/.test(bare)) return 'duration';
  const withoutLocale = bare.replace(/\[[^\]]*\]/g, '');
  const hasDate = /[yd]/.test(withoutLocale) || /m{3,}/.test(withoutLocale);
  const hasTime = /h/.test(withoutLocale);
  if (hasDate && hasTime) return 'datetime';
  if (hasDate) return 'date';
  return hasTime ? 'time' : 'plain';
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Excel stores dates as days since 1899-12-30, or 1904-01-01 in older Mac workbooks. */
export function formatSerial(serial: number, style: NumberStyle, base1904: boolean): string {
  const minutes = Math.round((serial - Math.floor(serial)) * 1440);
  const clock = `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
  if (style === 'duration') {
    const total = Math.round(serial * 1440);
    return `${Math.floor(total / 60)}:${pad(total % 60)}`;
  }
  if (style === 'time' || serial < 1) return clock;
  const epoch = base1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const day = new Date(epoch + Math.floor(serial) * 86_400_000);
  const date = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
  return style === 'datetime' && minutes > 0 ? `${date} ${clock}` : date;
}

/** XFD, the last column Excel has. */
const LAST_COLUMN = 16_383;

export function columnIndex(reference: string): number {
  const letters = /^[A-Z]+/i.exec(reference)?.[0].toUpperCase() ?? 'A';
  return [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
}

function richText(node: Element): string {
  // Phonetic hints (rPh) are not part of the visible text.
  return descendants(node, 't')
    .filter((t) => t.parentElement?.localName !== 'rPh')
    .map((t) => t.textContent ?? '')
    .join('');
}

/** Removes binary noise such as 0.30000000000000004 without rounding a real value. */
function plainNumber(raw: string): string {
  const value = Number(raw);
  return Number.isFinite(value) ? String(Number(value.toPrecision(12))) : raw;
}

export function extractXlsx(bytes: Uint8Array): ExtractedDocument {
  const parts = readZip(bytes, (name) => /^xl\/(workbook|sharedStrings|styles)\.xml$|^xl\/_rels\/|^xl\/worksheets\/[^/]+\.xml$/.test(name));
  const workbookXml = parts.get('xl/workbook.xml');
  if (!workbookXml) throw new DocumentError('This is not an Excel workbook', 'The file has no worksheets inside it.');
  const workbook = parseXml(workbookXml);
  const base1904 = ['1', 'true'].includes(attr(descendants(workbook, 'workbookPr')[0], 'date1904') ?? '');

  const shared = parts.has('xl/sharedStrings.xml')
    ? descendants(parseXml(parts.get('xl/sharedStrings.xml')!), 'si').map(richText)
    : [];

  const styles: NumberStyle[] = [];
  if (parts.has('xl/styles.xml')) {
    const doc = parseXml(parts.get('xl/styles.xml')!);
    const custom = new Map(descendants(doc, 'numFmt').map((n) => [Number(attr(n, 'numFmtId')), attr(n, 'formatCode') ?? '']));
    const cellXfs = descendants(doc, 'cellXfs')[0];
    for (const xf of cellXfs ? childrenNamed(cellXfs, 'xf') : []) {
      const id = Number(attr(xf, 'numFmtId') ?? 0);
      styles.push(custom.has(id) ? classifyFormat(custom.get(id)!) : (BUILT_IN[id] ?? 'plain'));
    }
  }

  const targets = new Map<string, string>();
  const rels = parts.get('xl/_rels/workbook.xml.rels');
  if (rels) descendants(parseXml(rels), 'Relationship').forEach((r) => targets.set(attr(r, 'Id')!, attr(r, 'Target')!));

  const warnings: string[] = [];
  const grids: Grid[] = [];
  for (const sheet of descendants(workbook, 'sheet')) {
    const name = attr(sheet, 'name') ?? 'Sheet';
    const relId = Array.from(sheet.attributes).find((a) => a.localName === 'id' && a.name !== 'sheetId')?.value ?? '';
    const target = targets.get(relId)?.replace(/^\/?(xl\/)?/, 'xl/');
    const xml = target && parts.get(target);
    if (!xml) continue;
    if (['hidden', 'veryHidden'].includes(attr(sheet, 'state') ?? '')) {
      warnings.push(`The worksheet “${name}” is hidden and was not read.`);
      continue;
    }
    const doc = parseXml(xml);
    const table = new Map<number, string[]>();
    for (const row of descendants(doc, 'row')) {
      if (table.size >= MAX_ROWS) {
        warnings.push(TOO_MANY_ROWS);
        break;
      }
      const cells: string[] = [];
      let next = 0;
      for (const c of childrenNamed(row, 'c')) {
        const reference = attr(c, 'r');
        const col = reference ? columnIndex(reference) : next;
        if (col > LAST_COLUMN) continue;
        next = col + 1;
        while (cells.length < col) cells.push('');
        cells[col] = cleanCell(cellValue(c, shared, styles, base1904));
      }
      table.set(Number(attr(row, 'r') ?? table.size + 1), cells);
    }
    // A cell merged down several rows applies to each of them, typically a date.
    for (const merge of descendants(doc, 'mergeCell')) {
      const [from, to] = (attr(merge, 'ref') ?? '').split(':');
      if (!from || !to || columnIndex(from) !== columnIndex(to)) continue;
      const col = columnIndex(from);
      const [r1, r2] = [from, to].map((ref) => Number(/\d+$/.exec(ref)?.[0]));
      const value = table.get(r1!)?.[col] ?? '';
      for (let r = r1! + 1; r <= Math.min(r2!, r1! + MAX_ROWS); r += 1) {
        const cells = table.get(r);
        if (cells) {
          while (cells.length <= col) cells.push('');
          cells[col] = value;
        }
      }
    }
    const rows: GridRow[] = [...table].sort(([a], [b]) => a - b).map(([number, cells]) => ({ cells: Array.from(cells, (c) => c ?? ''), number }));
    if (rows.some((r) => r.cells.some(Boolean))) grids.push({ label: name, rows });
  }
  return { kind: 'xlsx', grids, lines: [], warnings };
}

function cellValue(c: Element, shared: string[], styles: NumberStyle[], base1904: boolean): string {
  const type = attr(c, 't') ?? 'n';
  if (type === 'inlineStr') return richText(c);
  const raw = childrenNamed(c, 'v')[0]?.textContent ?? '';
  if (raw === '') return '';
  if (type === 's') return shared[Number(raw)] ?? '';
  if (type === 'b') return raw === '1' ? 'TRUE' : 'FALSE';
  if (type === 'd') return raw.replace('T', ' ').replace(/ 00:00(:00.*)?$/, '');
  if (type !== 'n') return raw;
  const style = styles[Number(attr(c, 's') ?? -1)] ?? 'plain';
  return style === 'plain' ? plainNumber(raw) : formatSerial(Number(raw), style, base1904);
}
