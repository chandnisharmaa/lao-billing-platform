import { describe, expect, it } from 'vitest';
import { previewLog } from '../../src/demo/preview';
import { RuleBook, cite } from '../../src/rules/rulebook';
import { flagsOn } from '../helpers';

describe('the marketing preview', () => {
  it('shows only what the product itself reports for those entries', () => {
    const book = new RuleBook();
    for (const entry of previewLog) {
      const flags = flagsOn([{ date: entry.date, description: entry.description, hours: Number(entry.hours) }]);
      if (!entry.flag) {
        expect(flags, entry.description).toEqual([]);
        continue;
      }
      const real = flags[0]!;
      expect(flags, entry.description).toHaveLength(1);
      expect(real.level).toBe(entry.flag.level);
      expect(real.confidence).toBe(entry.flag.confidence);
      const urls = real.ruleIds.flatMap((id) => book.get(id)!.sources.map((s) => cite(s).url.split('#')[0]));
      expect(urls).toContain(entry.flag.href);
      if (real.suggestion.edit?.type === 'append') expect(entry.flag.suggestion).toBe(entry.description + real.suggestion.edit.text);
    }
  });
});
