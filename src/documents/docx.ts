import { cleanCell } from './csv';
import type { ExtractedDocument, Grid, GridRow, TextLine } from './types';
import { DocumentError } from './types';
import { attr, childrenNamed, descendants, parseXml, readZip } from './zip';

/** Reads the visible text of a paragraph: accepted insertions in, tracked deletions out. */
function paragraphText(p: Element): string {
  let text = '';
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      switch (child.localName) {
        case 't':
          text += child.textContent ?? '';
          break;
        case 'tab':
          if (node.localName === 'r') text += '\t';
          break;
        case 'br':
        case 'cr':
          text += '\n';
          break;
        case 'noBreakHyphen':
          text += '-';
          break;
        case 'del':
        case 'moveFrom':
        case 'instrText':
        case 'delText':
        case 'pPr':
        case 'rPr':
        case 'txbxContent':
          break;
        case 'AlternateContent':
          childrenNamed(child, 'Choice').forEach(walk);
          break;
        default:
          walk(child);
      }
    }
  };
  walk(p);
  return text;
}

function cellText(cell: Element): string {
  return descendants(cell, 'p').map(paragraphText).join('\n');
}

function readTable(table: Element, index: number): Grid {
  const rows: GridRow[] = [];
  const merged: string[] = [];
  childrenNamed(table, 'tr').forEach((tr, r) => {
    if (childrenNamed(tr, 'trPr').some((p) => childrenNamed(p, 'del').length)) return;
    const cells: string[] = [];
    // Content controls can wrap cells, so look through them.
    const tcs = Array.from(tr.children).flatMap((c) =>
      c.localName === 'tc' ? [c] : c.localName === 'sdt' ? descendants(c, 'tc') : [],
    );
    for (const tc of tcs) {
      const props = childrenNamed(tc, 'tcPr')[0];
      const span = Number(attr(props && childrenNamed(props, 'gridSpan')[0], 'val') ?? 1) || 1;
      const vMerge = props && childrenNamed(props, 'vMerge')[0];
      let text = cleanCell(cellText(tc));
      if (vMerge) {
        if (attr(vMerge, 'val') === 'restart') merged[cells.length] = text;
        else text = merged[cells.length] ?? '';
      }
      cells.push(text);
      for (let i = 1; i < span; i += 1) cells.push('');
    }
    rows.push({ cells, number: r + 1 });
  });
  return { label: `Table ${index + 1}`, rows };
}

export function extractDocx(bytes: Uint8Array): ExtractedDocument {
  const parts = readZip(bytes, (name) => name === 'word/document.xml' || name === 'word/document2.xml');
  const xml = parts.get('word/document.xml') ?? parts.get('word/document2.xml');
  if (!xml) throw new DocumentError('This is not a Word document', 'The file has no document text inside it.');
  const doc = parseXml(xml);
  const body = descendants(doc, 'body')[0];
  if (!body) throw new DocumentError('This is not a Word document', 'The file has no document text inside it.');

  const isNested = (el: Element) => {
    for (let p = el.parentElement; p; p = p.parentElement) if (p.localName === 'tbl') return true;
    return false;
  };
  const grids = descendants(body, 'tbl')
    .filter((t) => !isNested(t))
    .map(readTable);
  const lines: TextLine[] = [];
  descendants(body, 'p')
    .filter((p) => !isNested(p))
    .forEach((p) => {
      for (const part of paragraphText(p).split('\n')) {
        const text = part.replace(/[ \u00a0]+/g, ' ').trim();
        if (text) lines.push({ text, number: lines.length + 1 });
      }
    });

  const warnings: string[] = [];
  if (descendants(body, 'del').length || descendants(body, 'ins').length)
    warnings.push('This document has tracked changes. Insertions were read as accepted and deletions were left out.');
  return { kind: 'docx', grids, lines, warnings };
}
