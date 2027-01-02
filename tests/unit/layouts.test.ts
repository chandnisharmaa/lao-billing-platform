import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { defaultOptions, planTables, readDocument, type ReadingOptions } from '../../src/documents/entries';
import { extractDocument } from '../../src/documents/extract';
import packages from '../fixtures/layouts/packages.json';
import truth from '../fixtures/layouts/truth.json';

/**
 * Layouts that real dockets use and that once went wrong. The files are invented, but each copies
 * the shape of a docket found in public filings or printed by common software.
 */
beforeAll(async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(createRequire(import.meta.url).resolve('pdfjs-dist/legacy/build/pdf.worker.min.mjs')).href;
});

async function read(name: string, change: Partial<ReadingOptions> = {}) {
  const doc = await extractDocument(new Uint8Array(readFileSync(resolve(__dirname, '../fixtures/layouts', name))), name);
  const plans = planTables(doc);
  const reading = readDocument(doc, plans, { ...defaultOptions(doc, plans), ...change });
  return { reading, rows: reading.entries.map(({ fields: f }) => ({ date: f.date, hours: f.hours, timekeeper: f.timekeeper, description: f.description })) };
}

describe('dockets inside larger documents', () => {
  it('finds both dockets in a package and leaves out the letter, the form and the fee summaries', async () => {
    const { rows } = await read('package.pdf');
    expect(rows).toEqual(packages['package.pdf']);
  });

  it('never mistakes alike entries on two pages for a page header', async () => {
    const { rows, reading } = await read('name-first.pdf');
    expect(rows).toEqual(packages['name-first.pdf']);
    expect(reading.setAside).toEqual([]);
  });

  it('reads compact dates, and an hours column for each lawyer', async () => {
    expect((await read('hours-by-lawyer.pdf')).rows).toEqual(packages['hours-by-lawyer.pdf']);
  });

  it('gives each description in a two-line listing to its own entry', async () => {
    expect((await read('two-lines.pdf')).rows).toEqual(packages['two-lines.pdf']);
  });
});

describe('awkward columns', () => {
  it.each(Object.entries(truth))('%s', async (name, expected) => {
    const { rows } = await read(name, expected.dayFirst ? { dateOrder: 'day-first' } : expected.monthFirst ? { dateOrder: 'month-first' } : {});
    expect(rows).toEqual(expected.rows);
  });
});
