import { useEffect, useRef, useState } from 'react';
import type { ReviewItem } from '../../../analysis/analyse';
import { editEntry, isEdited, restoreEntry, setEntryNote, setExcluded } from '../../../analysis/decisions';
import { DateInput, NumberInput, useDraft } from '../../../components/inputs';
import { Field, TextWithBlanks } from '../../../components/ui';
import { formatDate } from '../../../deadlines/dates';
import type { EntryFields, LogEntry, WorkLog } from '../../../domain/types';
import { inMinutes } from '../../../rules/rates';
import type { RuleBook } from '../../../rules/rulebook';
import { formatAmount, formatTime } from '../../format';
import { FlagCard } from './FlagCard';

function EntryFacts({ fields }: { fields: EntryFields }) {
  const times = [formatTime(fields.start), formatTime(fields.end)].filter(Boolean).join(' to ');
  return (
    <>
      <p className="entry-line">
        {[
          fields.date ? formatDate(fields.date) : fields.dateText || 'No date',
          fields.timekeeper,
          times,
          fields.hours === null ? (fields.kind === 'service' ? fields.hoursText || 'No hours' : '') : /[a-z:]/i.test(fields.hoursText) ? fields.hoursText : `${fields.hours} hours (${inMinutes(fields.hours)})`,
          formatAmount(fields.amount),
        ]
          .filter(Boolean)
          .join(', ')}
      </p>
      <p className="entry-text">{fields.description ? <TextWithBlanks text={fields.description} /> : <span className="missing">No description</span>}</p>
    </>
  );
}

export function EntryPanel({
  log,
  entry,
  items,
  book,
  change,
  select,
  previous,
  next,
}: {
  log: WorkLog;
  entry: LogEntry;
  items: ReviewItem[];
  book: RuleBook;
  change: (log: WorkLog) => void;
  select: (id: string) => void;
  previous: string | null;
  next: string | null;
}) {
  const [editing, setEditing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const note = useDraft(entry.note, (value) => change(setEntryNote(log, entry.id, value)));
  const edited = isEdited(entry);

  return (
    <section className="panel" aria-labelledby="entry-heading">
      <header className="panel-header">
        <h2 id="entry-heading" ref={heading} tabIndex={-1}>
          Entry {entry.position}
        </h2>
        <div className="flag-actions">
          <button type="button" className="btn btn-small" disabled={!previous} onClick={() => previous && select(previous)}>
            Previous flag
          </button>
          <button type="button" className="btn btn-small" disabled={!next} onClick={() => next && select(next)}>
            Next flag
          </button>
        </div>
      </header>

      <div className="entry-versions">
        <div>
          <h3>Original entry</h3>
          <EntryFacts fields={entry.original} />
          <p className="sub">
            {[entry.source.page ? `Page ${entry.source.page}` : '', entry.source.row ? `Row ${entry.source.row}` : ''].filter(Boolean).join(', ')} of {log.fileName}
          </p>
        </div>
        {edited && !editing && (
          <div className="entry-reviewed">
            <h3>Reviewed entry</h3>
            <EntryFacts fields={entry.current} />
          </div>
        )}
      </div>

      {editing ? (
        <EntryEditor
          key={entry.id}
          fields={entry.current}
          onCancel={() => setEditing(false)}
          onSave={(fields) => {
            setEditing(false);
            change(editEntry(log, entry.id, fields));
            heading.current?.focus();
          }}
        />
      ) : (
        <div className="flag-actions entry-actions">
          <button type="button" className="btn btn-small" onClick={() => setEditing(true)}>
            Edit entry
          </button>
          <button type="button" className="btn btn-small" onClick={() => change(setExcluded(log, entry.id, !entry.excluded))}>
            {entry.excluded ? 'Put back in' : 'Leave out'}
          </button>
          {(edited || entry.excluded) && (
            <button type="button" className="btn btn-small" onClick={() => change(restoreEntry(log, entry.id))}>
              Restore original
            </button>
          )}
        </div>
      )}
      {entry.excluded && <p className="excluded-note">Left out of the reviewed log. The original keeps it.</p>}

      <div className="flags">
        {items.length === 0 && <p className="muted">No flags on this entry.</p>}
        {items.map((item) => (
          <FlagCard key={item.finding.key} item={item} entry={entry} log={log} book={book} change={change} onEdit={() => setEditing(true)} related={select} />
        ))}
      </div>

      <Field label="Your note on this entry" hint="Only you see this. It isn’t added to the docket.">
        {(p) => <textarea {...p} {...note} rows={2} />}
      </Field>
    </section>
  );
}

function EntryEditor({ fields, onSave, onCancel }: { fields: EntryFields; onSave: (fields: Partial<EntryFields>) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(fields);
  const first = useRef<HTMLFormElement>(null);
  const set = (patch: Partial<EntryFields>) => setDraft((d) => ({ ...d, ...patch }));
  useEffect(() => first.current?.querySelector('textarea')?.focus(), []);
  return (
    <form
      ref={first}
      className="entry-editor"
      aria-label="Edit entry"
      onSubmit={(event) => {
        event.preventDefault();
        const { date, start, end, hours, timekeeper, description, amount, kind } = draft;
        onSave({ date, start, end, hours, timekeeper: timekeeper.trim(), description: description.trim(), amount, kind });
      }}
    >
      <Field label="Description" hint="Only describe work you did.">
        {(p) => <textarea {...p} rows={4} value={draft.description} onChange={(e) => set({ description: e.target.value })} />}
      </Field>
      <div className="editor-grid">
        <Field label="Date">{(p) => <DateInput {...p} value={draft.date} onChange={(date) => set({ date })} />}</Field>
        <Field label="Person">{(p) => <input {...p} type="text" value={draft.timekeeper} onChange={(e) => set({ timekeeper: e.target.value })} />}</Field>
        <Field label="Start">{(p) => <input {...p} type="time" value={draft.start ?? ''} onChange={(e) => set({ start: e.target.value || null })} />}</Field>
        <Field label="End">{(p) => <input {...p} type="time" value={draft.end ?? ''} onChange={(e) => set({ end: e.target.value || null })} />}</Field>
        {draft.kind === 'service' ? (
          <Field label="Hours">{(p) => <NumberInput {...p} value={draft.hours} onChange={(hours) => set({ hours })} />}</Field>
        ) : (
          <Field label="Amount ($)">{(p) => <NumberInput {...p} value={draft.amount} onChange={(amount) => set({ amount })} />}</Field>
        )}
        <Field label="Type">
          {(p) => (
            <select {...p} value={draft.kind} onChange={(e) => set({ kind: e.target.value as EntryFields['kind'] })}>
              <option value="service">Service</option>
              <option value="disbursement">Disbursement</option>
            </select>
          )}
        </Field>
      </div>
      <div className="flag-actions">
        <button type="submit" className="btn btn-small btn-primary">
          Save entry
        </button>
        <button type="button" className="btn btn-small" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
