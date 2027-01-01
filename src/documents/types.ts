import type { DocumentKind } from '../domain/types';

export interface GridRow {
  cells: string[];
  page?: number;
  /** Row number as a person would count it in the source. */
  number: number;
}

/** One table: a CSV file, a worksheet, a Word table, or a table rebuilt from a PDF. */
export interface Grid {
  label: string;
  rows: GridRow[];
  /** A long description may continue on rows of its own (PDF only). */
  wraps?: boolean;
}

export interface TextLine {
  text: string;
  page?: number;
  number: number;
}

export interface ExtractedDocument {
  kind: DocumentKind;
  grids: Grid[];
  /** Running text, used when no table can be found. */
  lines: TextLine[];
  /** Dated lines that fell outside every table. Shown so that nothing is dropped in silence. */
  outside?: TextLine[];
  warnings: string[];
  pageCount?: number;
}

/** A problem with the file that the lawyer can act on. The message is shown as written. */
export class DocumentError extends Error {
  constructor(readonly title: string, message: string) {
    super(message);
    this.name = 'DocumentError';
  }
}
