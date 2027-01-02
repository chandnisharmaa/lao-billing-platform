import { useMemo } from 'react';
import { today } from '../deadlines/dates';
import type { WorkLog } from '../domain/types';
import type { AppState } from '../persistence/store';
import { useAppState } from '../persistence/useStore';
import type { RuleBook } from '../rules/rulebook';
import { useRuleBook } from '../rules/useRuleBook';
import { reviewLog, surroundingsFor, type Review } from './analyse';

/** What a review depended on. Records are replaced when they change, so the same object is the same record. */
interface Kept {
  inputs: unknown[];
  review: Review;
}
const kept = new WeakMap<WorkLog, Kept>();

/** A long log takes a moment to check, and several parts of a page ask for the same one. */
function reviewOnce(log: WorkLog, state: Pick<AppState, 'cases' | 'logs'>, book: RuleBook, now: string): Review {
  const inputs = [book, now, state.cases.find((c) => c.id === log.caseId), ...(log.caseId ? state.logs.filter((l) => l.caseId === log.caseId) : [])];
  const known = kept.get(log);
  if (known && known.inputs.length === inputs.length && known.inputs.every((v, i) => v === inputs[i])) return known.review;
  const review = reviewLog(log, surroundingsFor(log, state, book, now));
  kept.set(log, { inputs, review });
  return review;
}

export function useReview(log: WorkLog): Review {
  const { cases, logs } = useAppState();
  const book = useRuleBook();
  const now = today();
  return useMemo(() => reviewOnce(log, { cases, logs }, book, now), [log, cases, logs, book, now]);
}

/** Open flag counts for every log, for the dashboard and lists. */
export function useOpenFlags(): Map<string, Review['open']> {
  const { cases, logs } = useAppState();
  const book = useRuleBook();
  const now = today();
  return useMemo(() => new Map(logs.map((l) => [l.id, reviewOnce(l, { cases, logs }, book, now).open])), [cases, logs, book, now]);
}
