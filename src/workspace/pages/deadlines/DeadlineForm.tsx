import { useState } from 'react';
import { DateInput } from '../../../components/inputs';
import { Field } from '../../../components/ui';
import { formatDate, parseISO, today } from '../../../deadlines/dates';
import { EVENT_TYPES, eventDeadline, toDeadline } from '../../../deadlines/official';
import type { Deadline } from '../../../domain/types';
import { newId, store } from '../../../persistence/store';
import { useAppState } from '../../../persistence/useStore';
import { useRuleBook } from '../../../rules/useRuleBook';
import { href } from '../../router';

export function parseReminders(text: string): number[] | null {
  const parts = text.split(/[,\s]+/).filter(Boolean);
  const days = parts.map(Number);
  if (days.some((d) => !Number.isInteger(d) || d < 0 || d > 730) || days.length > 8) return null;
  return [...new Set(days)].sort((a, b) => b - a);
}

/** Adds a deadline by hand, or edits one. */
export function DeadlineForm({ existing, onDone }: { existing: Deadline | null; onDone: () => void }) {
  const { cases, settings } = useAppState();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState(existing?.date ?? null);
  const [caseId, setCaseId] = useState(existing?.caseId ?? '');
  const [reminders, setReminders] = useState((existing?.reminderDays ?? settings.defaultReminderDays).join(', '));
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [tried, setTried] = useState(false);
  const errors = {
    title: title.trim() ? null : 'Say what is due.',
    date: date && parseISO(date) ? null : 'Enter a date.',
    reminders: parseReminders(reminders) ? null : 'Enter whole numbers of days, separated by commas. Up to eight.',
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (errors.title || errors.date || errors.reminders) return;
    const linked = cases.find((c) => c.id === caseId);
    const moved = existing?.origin === 'official' && existing.date !== date;
    const deadline: Deadline = {
      id: existing?.id ?? newId(),
      origin: existing?.origin ?? 'manual',
      basis: moved ? `${existing.basis} You changed the date from ${formatDate(existing.date)}.` : (existing?.basis ?? ''),
      ...(existing?.officialKind ? { officialKind: existing.officialKind } : {}),
      ...(existing?.ruleId ? { ruleId: existing.ruleId } : {}),
      // A date the lawyer typed over a calculated one came from somewhere better.
      confirmed: existing ? existing.confirmed || moved : true,
      completedAt: existing?.completedAt ?? null,
      isDemo: existing?.isDemo ?? linked?.isDemo ?? false,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      title: title.trim(),
      date: date!,
      caseId: caseId || null,
      reminderDays: parseReminders(reminders)!,
      notes,
    };
    void store.put('deadlines', deadline);
    store.record(`Deadline “${deadline.title}” ${existing ? 'changed' : 'added'}${linked ? ` for ${linked.reference}` : ''}`, href('deadlines'), deadline.isDemo);
    onDone();
  };

  return (
    <form className="deadline-form" onSubmit={save} noValidate aria-label={existing ? 'Edit deadline' : 'Add a deadline'}>
      <div className="field-grid">
        <Field label="What is due" error={tried ? errors.title : null}>
          {(p) => <input {...p} type="text" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />}
        </Field>
        <Field label="Date" error={tried ? errors.date : null}>
          {(p) => <DateInput {...p} value={date} onChange={setDate} />}
        </Field>
        <Field label="Case">
          {(p) => (
            <select {...p} value={caseId} onChange={(e) => setCaseId(e.target.value)}>
              <option value="">Not linked</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.reference}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Remind me, days before" error={tried ? errors.reminders : null}>
          {(p) => <input {...p} type="text" inputMode="numeric" value={reminders} onChange={(e) => setReminders(e.target.value)} />}
        </Field>
      </div>
      <Field label="Notes">{(p) => <input {...p} type="text" value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
      <div className="flag-actions form-gap">
        <button type="submit" className="btn btn-primary btn-small">
          {existing ? 'Save changes' : 'Save deadline'}
        </button>
        <button type="button" className="btn btn-small" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Works out a deadline from something that has just happened on a file. */
export function EventForm({ onDone }: { onDone: () => void }) {
  const { cases, settings } = useAppState();
  const book = useRuleBook();
  const types = EVENT_TYPES.filter((t) => book.isActive(t.ruleId));
  const [typeId, setTypeId] = useState(types[0]?.id ?? '');
  const [date, setDate] = useState<string | null>(today());
  const [caseId, setCaseId] = useState('');
  const type = types.find((t) => t.id === typeId);
  const result = type && date && parseISO(date) ? eventDeadline(type, date, book) : null;

  return (
    <form
      className="deadline-form"
      aria-label="Work out a deadline from an event"
      onSubmit={(event) => {
        event.preventDefault();
        if (!result) return;
        const linked = cases.find((c) => c.id === caseId) ?? null;
        void store.put('deadlines', toDeadline(result, newId(), linked, settings.defaultReminderDays.filter((d) => d <= 30)));
        store.record(`Deadline “${result.title}” added${linked ? ` for ${linked.reference}` : ''}`, href('deadlines'), linked?.isDemo ?? false);
        onDone();
      }}
    >
      <div className="field-grid">
        <Field label="What happened">
          {(p) => (
            <select {...p} autoFocus value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          label="On what date"
          hint={type?.fromDelivery ? 'Use the date the notice counts as delivered: the day after it was posted online, emailed or faxed, or the 7th day after mailing.' : undefined}
        >
          {(p) => <DateInput {...p} value={date} onChange={setDate} />}
        </Field>
        <Field label="Case">
          {(p) => (
            <select {...p} value={caseId} onChange={(e) => setCaseId(e.target.value)}>
              <option value="">Not linked</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.reference}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <p className="event-result" aria-live="polite">
        {result && type ? (
          <>
            <strong>
              {result.title} by {formatDate(result.date)}.
            </strong>{' '}
            {result.basis} <a href={href('rules', type.ruleId)}>See the rule</a>
            {type.fromDelivery && (
              <>
                {' '}
                and <a href={href('rules', 'deadline-deemed-delivery')}>when a notice counts as delivered</a>
              </>
            )}
          </>
        ) : (
          'Enter a date to see the deadline.'
        )}
      </p>
      <div className="flag-actions">
        <button type="submit" className="btn btn-primary btn-small" disabled={!result}>
          Track this deadline
        </button>
        <button type="button" className="btn btn-small" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
