import { useMemo } from 'react';
import { useAppState } from '../persistence/useStore';
import { RuleBook } from './rulebook';

export function useRuleBook(): RuleBook {
  const { ruleEdits } = useAppState();
  return useMemo(() => new RuleBook(ruleEdits), [ruleEdits]);
}
