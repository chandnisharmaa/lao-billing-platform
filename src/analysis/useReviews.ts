import { useMemo } from 'react';
import { today } from '../deadlines/dates';
import type { WorkLog } from '../domain/types';
import { useAppState } from '../persistence/useStore';
import { useRuleBook } from '../rules/useRuleBook';
import { reviewLog, surroundingsFor, type Review } from './analyse';

export function useReview(log: WorkLog): Review {
  const { cases, logs } = useAppState();
  const book = useRuleBook();
  const now = today();
  return useMemo(() => reviewLog(log, surroundingsFor(log, { cases, logs }, book, now)), [log, cases, logs, book, now]);
}

/** Open flag counts for every log, for the dashboard and lists. */
export function useOpenFlags(): Map<string, Review['open']> {
  const { cases, logs } = useAppState();
  const book = useRuleBook();
  const now = today();
  return useMemo(() => new Map(logs.map((l) => [l.id, reviewLog(l, surroundingsFor(l, { cases, logs }, book, now)).open])), [cases, logs, book, now]);
}
