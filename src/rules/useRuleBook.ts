import { useAppState } from '../persistence/useStore';
import { RuleBook } from './rulebook';
import type { RuleEdit } from './types';

const books = new WeakMap<RuleEdit[], RuleBook>();

/** One book for each set of edits, shared by every part of the page. */
export function useRuleBook(): RuleBook {
  const { ruleEdits } = useAppState();
  let book = books.get(ruleEdits);
  if (!book) books.set(ruleEdits, (book = new RuleBook(ruleEdits)));
  return book;
}
