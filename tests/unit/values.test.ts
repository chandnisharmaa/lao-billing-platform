import { describe, expect, it } from 'vitest';
import { parseDelimited, sniffDelimiter } from '../../src/documents/csv';
import { readLine } from '../../src/documents/entries';
import { headerRole, inferRoles } from '../../src/documents/headers';
import { inferDateOrder, matchDate, parseAmount, parseHours, parseTimePair, parseTimeRange } from '../../src/documents/values';
import { classifyFormat, formatSerial } from '../../src/documents/xlsx';

const date = (text: string, order: 'month-first' | 'day-first' = 'month-first') => matchDate(text, { order })?.date ?? null;

describe('dates', () => {
  it.each([
    ['2026-03-04', '2026-03-04'], ['2026/3/4', '2026-03-04'], ['March 4, 2026', '2026-03-04'], ['Mar. 4, 2026', '2026-03-04'],
    ['4 March 2026', '2026-03-04'], ['4-Mar-26', '2026-03-04'], ['Wednesday, March 4, 2026', '2026-03-04'], ['Sept 9, 2026', '2026-09-09'],
    ['31/03/2026', '2026-03-31'], ['03/31/2026', '2026-03-31'], ['2026-03-04 09:30', '2026-03-04'], ['4th of May 2026', '2026-05-04'],
  ])('%s', (text, expected) => expect(date(text)).toBe(expected));

  it('refuses impossible dates and reports a missing year', () => {
    expect(date('2024-06-31')).toBeNull();
    expect(date('Trial prep')).toBeNull();
    expect(matchDate('March 4', { order: 'month-first' })).toMatchObject({ date: null, missingYear: true });
    expect(matchDate('March 4 9:30 am', { order: 'month-first' })).toMatchObject({ missingYear: true, text: 'March 4' });
    expect(matchDate('March 4', { order: 'month-first', year: 2026 })!.date).toBe('2026-03-04');
  });

  it('settles day and month order from the rest of the column', () => {
    expect(inferDateOrder(['03/04/2026', '15/04/2026'])).toEqual({ order: 'day-first', certain: true });
    expect(inferDateOrder(['03/04/2026', '03/15/2026'])).toEqual({ order: 'month-first', certain: true });
    expect(inferDateOrder(['03/04/2026', '04/04/2026', '02/05/2026'])).toEqual({ order: 'day-first', certain: false });
    expect(inferDateOrder(['March 4, 2026'])).toBeNull();
  });
});

describe('times', () => {
  it.each([
    ['9:30 am – 10:45 am', '09:30', '10:45'], ['9:30 - 10:45 a.m.', '09:30', '10:45'], ['11:30 to 1:00 pm', '11:30', '13:00'],
    ['1:30-3:00 pm', '13:30', '15:00'], ['13:05-14:20', '13:05', '14:20'], ['9:00 am – 12:00 pm, 1:00 pm – 4:30 pm', '09:00', '16:30'],
    ['12:00 pm to 1:00 pm', '12:00', '13:00'], ['12:15 am to 1:00 am', '00:15', '01:00'],
  ])('%s', (text, start, end) => expect(parseTimeRange(text)).toMatchObject({ start, end }));

  it('reads bare afternoon times as the afternoon and says it did', () => {
    expect(parseTimePair('1:30', '3:00')).toEqual({ start: '13:30', end: '15:00', assumedAfternoon: true });
    expect(parseTimePair('9:30', '12:15')).toEqual({ start: '09:30', end: '12:15', assumedAfternoon: false });
    expect(parseTimePair('0930', '1045')).toMatchObject({ start: '09:30', end: '10:45' });
    expect(parseTimePair('', '')).toMatchObject({ start: null, end: null });
  });
});

describe('durations and amounts', () => {
  it.each([
    ['1.4', 1.4], ['.3', 0.3], ['0,5', 0.5], ['1.4 hrs', 1.4], ['1:30', 1.5], ['90 min', 1.5], ['10 minutes', 0.1667], ['1 hr 15 min', 1.25], ['2h', 2], ['-1', -1],
  ])('%s hours', (text, hours) => expect(parseHours(text).hours).toBe(hours));
  it('does not read other text as hours', () => {
    expect(parseHours('n/a').hours).toBeNull();
    expect(parseHours('$45.00').hours).toBeNull();
  });
  it('reads money', () => {
    expect(parseAmount('$1,234.50')).toBe(1234.5);
    expect(parseAmount('(18.00)')).toBe(-18);
    expect(parseAmount('abc')).toBeNull();
  });
});

describe('columns', () => {
  it('knows the headings billing software uses', () => {
    expect(['Date of Service', 'Particulars', 'Solicitor #', 'From:', 'Hrs', 'Time of day', 'Amount ($)'].map(headerRole)).toEqual([
      'date', 'description', 'timekeeper', 'start', 'hours', 'range', 'amount',
    ]);
  });
  it('works out columns that have no headings', () => {
    // The column order LAO uses in its own sample docket, which has no heading row.
    expect(
      inferRoles(null, [
        ['2026-02-05', 'Meet with client to prepare motion', '4800001', '3:30 pm', '4:55 pm', '1.4', '108.58'],
        ['2026-02-05', 'Draft financial statement and affidavit', '4800001', '4:55 pm', '6:00 pm', '1.1', '85.32'],
      ]),
    ).toEqual(['date', 'description', 'timekeeper', 'start', 'end', 'hours', 'amount']);
  });
  it('tells a duration from a time of day under the heading "Time"', () => {
    expect(inferRoles(['Date', 'Work', 'Time'], [['2026-02-05', 'Call client', '0.2']])).toEqual(['date', 'description', 'hours']);
    expect(inferRoles(['Date', 'Work', 'Time'], [['2026-02-05', 'Call client', '9:00 - 9:30 am']])).toEqual(['date', 'description', 'range']);
  });
});

describe('running text', () => {
  it('separates the work from its times, hours and amount', () => {
    expect(readLine('Meet with client 4800006 3:30 pm 4:55 pm 1.4 108.58')).toMatchObject({
      description: 'Meet with client', timekeeper: '4800006', start: '15:30', end: '16:55', hours: 1.4, amount: 108.58,
    });
    expect(readLine('– Reviewed 3 emails and 12 pages of disclosure (0.4)')).toMatchObject({ description: 'Reviewed 3 emails and 12 pages of disclosure', hours: 0.4 });
    expect(readLine('Attend court for motion 2026')).toMatchObject({ description: 'Attend court for motion 2026', hours: null });
  });
});

describe('file formats', () => {
  it('parses quoted CSV fields', () => {
    expect(parseDelimited('a,"b, ""c""\nd",e\r\nf,,', ',')).toEqual([['a', 'b, "c"\nd', 'e'], ['f', '', '']]);
    expect(sniffDelimiter('date;work;hrs\n1;a, b, c;2\n2;d;3')).toBe(';');
  });
  it('reads Excel serial dates, times and durations', () => {
    expect(formatSerial(46085, 'date', false)).toBe('2026-03-04');
    expect(formatSerial(46085 - 1462, 'date', true)).toBe('2026-03-04');
    expect(formatSerial(0.6458333333, 'time', false)).toBe('15:30');
    expect(formatSerial(1.25, 'duration', false)).toBe('30:00');
    expect([classifyFormat('mmm d, yyyy'), classifyFormat('h:mm AM/PM'), classifyFormat('[h]:mm'), classifyFormat('0.0'), classifyFormat('yyyy-mm-dd hh:mm')]).toEqual([
      'date', 'time', 'duration', 'plain', 'datetime',
    ]);
  });
});
