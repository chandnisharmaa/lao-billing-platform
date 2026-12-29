import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { defaultOptions, planTables, readDocument, type DraftEntry } from '../../src/documents/entries';
import { extractDocument, fingerprint, identify } from '../../src/documents/extract';
import { DocumentError } from '../../src/documents/types';
import truth from '../fixtures/truth.json';

const file = (name: string) => new Uint8Array(readFileSync(resolve(__dirname, '../fixtures', name)));

beforeAll(async () => {
  // In the browser the bundler supplies the worker address.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const worker = createRequire(import.meta.url).resolve('pdfjs-dist/legacy/build/pdf.worker.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(worker).href;
});

async function read(name: string, change: Partial<Parameters<typeof readDocument>[2]> = {}) {
  const doc = await extractDocument(file(name), name);
  const plans = planTables(doc);
  return { doc, plans, reading: readDocument(doc, plans, { ...defaultOptions(doc, plans), ...change }) };
}

const pick = (e: DraftEntry) => ({
  date: e.fields.date,
  timekeeper: e.fields.timekeeper,
  start: e.fields.start,
  end: e.fields.end,
  hours: e.fields.hours,
  description: e.fields.description,
});

describe('extraction accuracy: every field of every entry matches the source', () => {
  it.each([
    ['log.csv', 'comma-separated with a title block'],
    ['log-windows.csv', 'Windows export: semicolons, day first, h:mm durations'],
    ['log.xlsx', 'Excel dates and times'],
    ['log-table.docx', 'Word table'],
    ['log.pdf', 'PDF with wrapped cells over two pages'],
    ['log-from-word.pdf', 'PDF saved from Word'],
    ['log-from-excel.pdf', 'PDF saved from Excel, cells aligned to the bottom'],
  ])('%s (%s)', async (name) => {
    const { reading } = await read(name);
    expect(reading.entries.map(pick)).toEqual(truth.entries);
  });

  it('log-prose.docx (Word paragraphs, no table)', async () => {
    const { reading } = await read('log-prose.docx');
    // Running text names no timekeeper, so none is reported.
    expect(reading.entries.map(pick)).toEqual(truth.entries.map((e) => ({ ...e, timekeeper: '' })));
  });
});

describe('what the reader sets aside or assumes is reported', () => {
  it('leaves totals out and says so', async () => {
    const { reading } = await read('log.csv');
    expect(reading.setAside.map((s) => s.reason)).toEqual(['Looks like a total']);
  });

  it('ignores a worksheet that is not a log', async () => {
    const { plans } = await read('log.xlsx');
    expect(plans.map((p) => [p.grid.label, p.include])).toEqual([['Dockets', true], ['Contacts', false]]);
  });

  it('keeps gaps as gaps in a messy log', async () => {
    const { reading } = await read('log-messy.csv', { dateOrder: 'day-first' });
    expect(reading.entries.map((e) => [e.fields.date, e.fields.hours, e.fields.description, e.fields.kind])).toEqual([
      ['2026-04-03', 3.5, 'Trial prep', 'service'],
      [null, 0.1667, 'Voicemail left for client', 'service'],
      ['2026-04-04', 0.25, 'Review file', 'service'],
      ['2026-04-04', 0.25, 'Review file', 'service'],
      ['2026-04-05', 1, '', 'service'],
      ['2026-04-06', null, 'Parking at courthouse', 'disbursement'],
    ]);
    expect(reading.setAside.map((s) => s.text)).toEqual(['Remember to ask about pension', 'Call with client', 'Subtotal 5.2 $18.00']);
    expect(reading.blankDates).toBe(1);
    // 04/04 reads the same either way, so three dates are open to question.
    expect(reading.ambiguousDates).toBe(3);
  });

  it('repeats a blank date and restores a set-aside row only when asked', async () => {
    const first = await read('log-messy.csv', { dateOrder: 'day-first' });
    const call = first.reading.setAside.find((s) => s.text === 'Call with client')!;
    const { reading } = await read('log-messy.csv', { dateOrder: 'day-first', repeatDates: true, keepRows: [call.key] });
    expect(reading.entries[1]!.fields.date).toBe('2026-04-03');
    expect(reading.entries.map((e) => e.fields.description)).toContain('Call with client');
  });
});

describe('unfamiliar headings', () => {
  it('are recognised from the dates beneath them, not read as an entry', async () => {
    const bytes = new TextEncoder().encode('When,Item,Effort\n2026-03-02,Review pension valuation,0.4\n2026-03-03,Draft reply on arrears,0.3\n');
    const doc = await extractDocument(bytes, 'odd.csv');
    const plans = planTables(doc);
    expect(plans[0]).toMatchObject({ headerRow: 0, roles: ['date', 'description', 'hours'] });
    const reading = readDocument(doc, plans, defaultOptions(doc, plans));
    expect([reading.entries.length, reading.setAside.length]).toEqual([2, 0]);
  });
});

describe('files that cannot be read explain why', () => {
  const failure = async (bytes: Uint8Array, name: string) => {
    try {
      await extractDocument(bytes, name);
    } catch (error) {
      if (error instanceof DocumentError) return error.title;
      throw error;
    }
    return 'no error';
  };

  it('names scans, locked, damaged, empty and unsupported files', async () => {
    expect(await failure(file('scan.pdf'), 'scan.pdf')).toBe('This PDF is a scan');
    expect(await failure(file('locked.pdf'), 'locked.pdf')).toBe('This PDF is password-protected');
    expect(await failure(file('log.pdf').slice(0, 900), 'cut.pdf')).toBe('This PDF could not be opened');
    expect(await failure(file('log.xlsx').slice(0, 3000), 'cut.xlsx')).toMatch(/can’t be read|damaged/);
    expect(await failure(new Uint8Array(), 'empty.csv')).toBe('This file is empty');
    expect(await failure(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]), 'photo.jpg')).toBe('This is a picture');
    expect(await failure(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0]), 'old.doc')).toMatch(/older Office format/);
    expect(await failure(new Uint8Array(26 * 1024 * 1024), 'huge.csv')).toBe('This file is too large');
  });

  it('goes by contents, not the extension', () => {
    expect(identify(file('log.pdf'), 'log.csv')).toBe('pdf');
    expect(identify(file('log.xlsx'), 'log.docx')).toBe('xlsx');
  });
});

describe('the original file', () => {
  it('is not altered by reading it', async () => {
    for (const name of ['log.pdf', 'log.xlsx', 'log-table.docx', 'log.csv']) {
      const bytes = file(name);
      const before = await fingerprint(bytes);
      await extractDocument(bytes, name);
      expect(await fingerprint(bytes)).toBe(before);
      expect(before).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});
