import { useState } from 'react';
import { attentionFor, linksFor } from '../../cases/cases';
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
  unconfirmed: 'Not confirmed',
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

  return (
    <>
      <PageHeader
        title="Billing Deadlines"
        intro="LAO dates are calculated for each certificate from rules in the rules database. Add your own alongside them."
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={() => setAdding('manual')}>
              Add a deadline
            </button>
            <button type="button" className="btn" onClick={() => setAdding('event')}>
              Something happened on a file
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
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Cases needing attention">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Case</th>
                  <th scope="col">Next deadline</th>
                  <th scope="col" className="num">Overdue</th>
                  <th scope="col">Why</th>
                  <th scope="col">LAO dates</th>
                </tr>
              </thead>
              <tbody>
                {overview.map(({ record, next, overdue, untracked, attention }) => (
                  <tr key={record.id}>
                    <th scope="row">
                      <a className="reference-link" href={href('cases', record.id)}>{record.reference}</a>
                      {record.isDemo && <DemoTag />}
                    </th>
                    <td>
                      {next ? (
                        <>
                          {formatDate(next.date, 'short')}
                          <span className="sub">{next.title}</span>
                        </>
                      ) : (
                        <span className="muted">None tracked</span>
                      )}
                    </td>
                    <td className="num">{overdue || <span className="muted">0</span>}</td>
                    <td>{attention.map((a) => a.text).join('. ') || <span className="muted">Deadlines not all tracked</span>}</td>
                    <td>
                      {untracked > 0 ? (
                        <button type="button" className="btn-quiet" onClick={() => setCaseId(record.id)}>
                          Review {plural(untracked, 'date')}
                          <span className="visually-hidden"> for {record.reference}</span>
                        </button>
                      ) : (
                        <span className="muted">{record.issueDate ? 'All tracked' : 'Needs an issue date'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Deadlines">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Deadline</th>
                  <th scope="col">Case</th>
                  <th scope="col">Reminders</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) =>
                  editing === d.id ? (
                    <tr key={d.id}>
                      <td colSpan={6}>
                        <DeadlineForm existing={d} onDone={() => setEditing(null)} />
                      </td>
                    </tr>
                  ) : (
                    <tr key={d.id}>
                      <td className="nowrap">
                        {formatDate(d.date, 'short')}
                        {!d.completedAt && <span className="sub">{describeDistance(daysBetween(now, d.date))}</span>}
                      </td>
                      <th scope="row" className="deadline-what">
                        {d.title}
                        {d.isDemo && <DemoTag />}
                        <span className="sub">
                          {d.origin === 'official' ? 'LAO rule. ' : 'Added by you. '}
                          {d.basis} {d.ruleId && <a href={href('rules', d.ruleId)}>See the rule</a>}
                        </span>
                        {d.notes && <span className="sub">Note: {d.notes}</span>}
                      </th>
                      <td>
                        <CaseLink id={d.caseId} />
                      </td>
                      <td>{d.reminderDays.length ? `${d.reminderDays.join(', ')} days before` : <span className="muted">None</span>}</td>
                      <td>
                        <span className={`status status-${deadlineState(d, now)}`}>{DEADLINE_STATE_LABEL[deadlineState(d, now)]}</span>
                        {d.origin === 'official' && <span className="sub">{d.confirmed ? 'Confirmed' : 'Not confirmed'}</span>}
                      </td>
                      <td className="row-actions">
                        {!d.completedAt && d.origin === 'official' && !d.confirmed && (
                          <button type="button" className="btn-quiet" onClick={() => update(d, { confirmed: true }, `“${d.title}” confirmed against the certificate`)}>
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
                      </td>
                    </tr>
                  ),
                )}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted">
                      Nothing under this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="block">
        <h2>Reminders outside this browser</h2>
        <p className="fieldset-hint">
          Reminders here appear only while the workspace is open, because nothing runs on a server. For alerts on your phone or computer, add your deadlines to your
          own calendar. The file holds case references and deadline names, and goes wherever your calendar syncs.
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
