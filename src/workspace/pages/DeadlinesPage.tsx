import { useState } from 'react';
import { attentionFor, linksFor } from '../../cases/cases';
import { DataTable } from '../../components/DataTable';
import { ConfirmButton, DemoTag, EmptyState, Field, Notice } from '../../components/ui';
import { daysBetween, describeDistance, formatDate, today } from '../../deadlines/dates';
import { toCalendar } from '../../deadlines/ics';
import { compareOfficial } from '../../deadlines/official';
import { activeReminder, byDate, DEADLINE_STATE_LABEL, deadlineState } from '../../deadlines/status';
import type { Deadline } from '../../domain/types';
import { download } from '../../exports/download';
import { store } from '../../persistence/store';
import { useAppState } from '../../persistence/useStore';
import { useRuleBook } from '../../rules/useRuleBook';
import type { PageProps } from '../App';
import { plural } from '../format';
import { PageHeader } from '../PageHeader';
import { href } from '../router';
import { CaseLink } from '../tables';
import { DeadlineForm, EventForm } from './deadlines/DeadlineForm';
import { OfficialPanel } from './deadlines/OfficialPanel';

type Filter = 'open' | 'overdue' | 'soon' | 'unconfirmed' | 'done';

const FILTER_LABEL: Record<Filter, string> = {
  open: 'All open',
  overdue: 'Overdue',
  soon: 'Due in 30 days',
  unconfirmed: 'Not checked yet',
  done: 'Done',
};

export function DeadlinesPage(_: PageProps) {
  const state = useAppState();
  const book = useRuleBook();
  const now = today();
  const [adding, setAdding] = useState<'none' | 'manual' | 'event'>('none');
  const [filter, setFilter] = useState<Filter>('open');
  const [caseId, setCaseId] = useState('');
  const [editing, setEditing] = useState<string | null>(null);

  const inCase = state.deadlines.filter((d) => !caseId || d.caseId === caseId);
  const matches = (d: Deadline, f: Filter) => {
    const s = deadlineState(d, now);
    if (f === 'done') return s === 'done';
    if (s === 'done') return false;
    if (f === 'unconfirmed') return d.origin === 'official' && !d.confirmed;
    return f === 'open' || s === f;
  };
  const rows = inCase.filter((d) => matches(d, filter)).sort(byDate);
  const reminders = state.deadlines.filter((d) => activeReminder(d, now) !== null).sort(byDate);
  const selectedCase = state.cases.find((c) => c.id === caseId);
  const activeCases = state.cases.filter((c) => c.status === 'active');
  const overview = activeCases
    .map((c) => {
      const links = linksFor(c.id, state);
      const open = links.deadlines.filter((d) => !d.completedAt).sort(byDate);
      return {
        record: c,
        next: open.find((d) => d.date >= now) ?? null,
        overdue: open.filter((d) => d.date < now).length,
        untracked: compareOfficial(c, state.deadlines, book).filter((r) => !r.saved && r.official.date >= now).length,
        attention: attentionFor(c, links, now),
      };
    })
    .filter((o) => o.overdue || o.untracked || o.attention.length);

  const update = (d: Deadline, change: Partial<Deadline>, text: string) => {
    void store.put('deadlines', { ...d, ...change });
    store.record(text, href('deadlines'), d.isDemo);
  };
  const open = state.deadlines.filter((d) => !d.completedAt).sort(byDate);

  const actions = (d: Deadline) => (
    <>
      {!d.completedAt && d.origin === 'official' && !d.confirmed && (
        <button type="button" className="btn-quiet" onClick={() => update(d, { confirmed: true }, `“${d.title}” checked against the certificate`)}>
          Matches certificate
        </button>
      )}
      <button
        type="button"
        className="btn-quiet"
        onClick={() =>
          d.completedAt
            ? update(d, { completedAt: null }, `Deadline “${d.title}” reopened`)
            : update(d, { completedAt: new Date().toISOString() }, `Deadline “${d.title}” marked done`)
        }
      >
        {d.completedAt ? 'Reopen' : 'Mark done'}
      </button>
      <button type="button" className="btn-quiet" onClick={() => setEditing(d.id)}>
        Edit
      </button>
      <ConfirmButton
        quiet
        label="Delete"
        confirmLabel="Delete"
        message={`Delete “${d.title}”?`}
        onConfirm={() => {
          void store.remove({ deadlines: [d.id] });
          store.record(`Deadline “${d.title}” deleted`, null, d.isDemo);
        }}
      />
    </>
  );

  return (
    <>
      <PageHeader
        title="Billing Deadlines"
        intro="Tenths works out LAO’s dates from each certificate. You can add your own dates too."
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={() => setAdding('manual')}>
              Add a deadline
            </button>
            <button type="button" className="btn" onClick={() => setAdding('event')}>
              Work out a deadline
            </button>
          </>
        }
      />
      {adding === 'manual' && <DeadlineForm existing={null} onDone={() => setAdding('none')} />}
      {adding === 'event' && <EventForm onDone={() => setAdding('none')} />}

      {reminders.length > 0 && (
        <Notice tone="caution" title={`${plural(reminders.length, 'reminder')} for today`}>
          <ul>
            {reminders.slice(0, 8).map((d) => (
              <li key={d.id}>
                {d.title}
                {d.caseId && (
                  <>
                    , <CaseLink id={d.caseId} />
                  </>
                )}
                : {formatDate(d.date)} ({describeDistance(daysBetween(now, d.date)).toLowerCase()})
              </li>
            ))}
          </ul>
          {reminders.length > 8 && <p>and {reminders.length - 8} more below</p>}
        </Notice>
      )}

      {overview.length > 0 && (
        <section className="block">
          <h2>Cases needing attention</h2>
          <DataTable
            label="Cases needing attention"
            rows={overview}
            rowKey={(o) => o.record.id}
            columns={[
              {
                head: 'Case',
                title: true,
                cell: ({ record }) => (
                  <>
                    <a className="reference-link" href={href('cases', record.id)}>
                      {record.reference}
                    </a>
                    {record.isDemo && <DemoTag />}
                  </>
                ),
              },
              {
                head: 'Next deadline',
                phone: 'label',
                cell: ({ next }) =>
                  next ? (
                    <>
                      {formatDate(next.date, 'short')}
                      <span className="sub">{next.title}</span>
                    </>
                  ) : (
                    <span className="muted">None</span>
                  ),
              },
              { head: 'Overdue', num: true, phone: 'label', cell: ({ overdue }) => overdue || <span className="muted">0</span> },
              { head: 'Why', cell: ({ attention }) => attention.map((a) => a.text).join('. ') || <span className="muted">Some LAO dates aren’t being tracked</span> },
              {
                head: 'LAO dates',
                phone: 'label',
                cell: ({ record, untracked }) =>
                  untracked > 0 ? (
                    <button type="button" className="btn-quiet" onClick={() => setCaseId(record.id)}>
                      Add {plural(untracked, 'date')}
                      <span className="visually-hidden"> for {record.reference}</span>
                    </button>
                  ) : (
                    <span className="muted">{record.issueDate ? 'All tracked' : 'Needs an issue date'}</span>
                  ),
              },
            ]}
          />
        </section>
      )}

      <section className="block">
        <h2>Deadlines</h2>
        <div className="toolbar">
          <Field label="Show">
            {(p) => (
              <select {...p} value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
                {(Object.keys(FILTER_LABEL) as Filter[]).map((f) => (
                  <option key={f} value={f}>
                    {FILTER_LABEL[f]} ({inCase.filter((d) => matches(d, f)).length})
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Case">
            {(p) => (
              <select {...p} value={caseId} onChange={(e) => setCaseId(e.target.value)}>
                <option value="">All cases</option>
                {state.cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.reference}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        {selectedCase && (
          <div className="official-block">
            <h3>LAO dates for {selectedCase.reference}</h3>
            <OfficialPanel key={selectedCase.id} record={selectedCase} />
          </div>
        )}
        {state.deadlines.length === 0 ? (
          <EmptyState title="No deadlines yet">
            <p>
              {state.cases.length ? 'Choose a case above to calculate its LAO deadlines, or add one of your own.' : 'Add a case with its certificate issue date to calculate LAO deadlines, or add one of your own.'}
            </p>
          </EmptyState>
        ) : (
          <DataTable
            label="Deadlines"
            rows={rows}
            rowKey={(d) => d.id}
            empty="Nothing here."
            expanded={(d) => (editing === d.id ? <DeadlineForm existing={d} onDone={() => setEditing(null)} /> : null)}
            columns={[
              {
                head: 'Date',
                nowrap: true,
                phone: 'end',
                cell: (d) => (
                  <>
                    {formatDate(d.date, 'short')}
                    {!d.completedAt && <span className="sub">{describeDistance(daysBetween(now, d.date))}</span>}
                  </>
                ),
              },
              {
                head: 'Deadline',
                title: true,
                cell: (d) => (
                  <>
                    {d.title}
                    {d.isDemo && <DemoTag />}
                    <span className="sub">
                      {d.origin === 'official' ? '' : 'Added by you. '}
                      {d.basis} {d.ruleId && <a href={href('rules', d.ruleId)}>See the rule</a>}
                    </span>
                    {d.notes && <span className="sub">Note: {d.notes}</span>}
                  </>
                ),
              },
              { head: 'Case', cell: (d) => <CaseLink id={d.caseId} /> },
              {
                head: 'Reminders',
                phone: 'hide',
                cell: (d) => (d.reminderDays.length ? `${d.reminderDays.join(', ')} days before` : <span className="muted">None</span>),
              },
              {
                head: 'Status',
                cell: (d) => (
                  <>
                    <span className={`status status-${deadlineState(d, now)}`}>{DEADLINE_STATE_LABEL[deadlineState(d, now)]}</span>
                    {d.origin === 'official' && <span className="sub">{d.confirmed ? 'Checked against certificate' : 'Not checked against certificate'}</span>}
                  </>
                ),
              },
              { head: 'Actions', cell: (d) => <div className="row-actions">{actions(d)}</div> },
            ]}
          />
        )}
      </section>

      <section className="block">
        <h2>Get reminders on your phone</h2>
        <p className="fieldset-hint">
          Tenths can only remind you while it’s open. To get an alert any time, download this file and open it in your calendar. It contains your case references and deadline
          names, so they’ll go wherever your calendar syncs.
        </p>
        <button
          type="button"
          className="btn"
          disabled={!open.length}
          onClick={() => {
            const reference = (id: string | null) => state.cases.find((c) => c.id === id)?.reference ?? null;
            download(toCalendar(open, reference), 'billing-deadlines.ics', 'text/calendar;charset=utf-8');
          }}
        >
          Download calendar file ({plural(open.length, 'deadline')})
        </button>
      </section>
    </>
  );
}
