import type { Deadline, ISODate } from '../domain/types';
import { daysBetween } from './dates';

export type DeadlineState = 'done' | 'overdue' | 'soon' | 'upcoming';

export const DEADLINE_STATE_LABEL: Record<DeadlineState, string> = {
  done: 'Done',
  overdue: 'Overdue',
  soon: 'Due soon',
  upcoming: 'Upcoming',
};

export function deadlineState(deadline: Deadline, now: ISODate, soonDays = 30): DeadlineState {
  if (deadline.completedAt) return 'done';
  const days = daysBetween(now, deadline.date);
  if (days < 0) return 'overdue';
  return days <= soonDays ? 'soon' : 'upcoming';
}

/**
 * The reminder that currently applies: the closest lead time already reached. A deadline with
 * reminders at 30 and 14 days shows the 30-day reminder from day 30 and the 14-day one from day 14.
 */
export function activeReminder(deadline: Deadline, now: ISODate): number | null {
  if (deadline.completedAt) return null;
  const days = daysBetween(now, deadline.date);
  if (days < 0) return null;
  const reached = deadline.reminderDays.filter((lead) => days <= lead);
  return reached.length ? Math.min(...reached) : null;
}

export function byDate(a: Deadline, b: Deadline): number {
  return a.date.localeCompare(b.date) || a.title.localeCompare(b.title);
}
