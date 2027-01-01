import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHIPPED } from '../../build/plugins';
import { BUILT_IN_RULES } from '../../src/rules/data';
import { inMinutes, TIER_ONE, worth } from '../../src/rules/rates';

describe('what an amount of time means', () => {
  it('uses the current Tier 1 rate from the rules database', () => {
    const table = BUILT_IN_RULES.find((r) => r.id === 'tariff-hourly-rates')!.table!;
    const tierOne = table.rows.find((r) => r[0] === 'Tier 1')!;
    expect(tierOne.at(-1)).toBe(`$${TIER_ONE.rate.toFixed(2)}`);
    expect(table.columns.at(-1)).toBe('Issued from Apr 1, 2025');
    expect(TIER_ONE.since).toBe('April 1, 2025');
  });

  it('turns tenths into minutes and dollars', () => {
    expect([0.1, 0.4, 1, 1.8, 2.1].map(inMinutes)).toEqual(['6 minutes', '24 minutes', '1 hour', '1 hour 48 minutes', '2 hours 6 minutes']);
    expect([0.1, 0.4, 0.5, 1, 12.2].map(worth)).toEqual(['$12.64', '$50.54', '$63.18', '$126.35', '$1,541.47']);
  });
});

const filesIn = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? filesIn(`${folder}/${f.name}`) : [`${folder}/${f.name}`]));

describe('open source notices', () => {
  it('cover every package the site imports', () => {
    const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies: Record<string, string> };
    const code = filesIn('src').map((f) => readFileSync(f, 'utf8')).join('\n');
    const imported = Object.keys(dependencies).filter((name) => code.includes(`'${name}'`) || code.includes(`'${name}/`));
    expect(imported.length).toBeGreaterThan(4);
    for (const name of imported) expect(SHIPPED).toContain(name);
  });
});
