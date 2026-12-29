import { useMemo, useState } from 'react';
import {
  MATTER_TYPES,
  attentionFor,
  blankCase,
  caseTermination,
  formatHours,
  hoursRemaining,
  hoursRequested,
  linksFor,
  validateCase,
  type CaseErrors,
} from '../../cases/cases';
import { DateInput, NumberInput } from '../../components/inputs';
import { DemoTag, EmptyState, Field, Notice } from '../../components/ui';
import { formatDate, today } from '../../deadlines/dates';
import { byDate } from '../../deadlines/status';
import { PRACTICE_AREA_LABEL, type CaseRecord, type PracticeArea, type TravelAuthorization } from '../../domain/types';
import { deleteCase } from '../../persistence/actions';
import { newId, store } from '../../persistence/store';
import { useAppState } from '../../persistence/useStore';
import type { PageProps } from '../App';
import { PageHeader } from '../PageHeader';
import { go, href } from '../router';
import { DeadlineRows, LogRows, RequestRows } from '../tables';
import { OfficialPanel } from './deadlines/OfficialPanel';
import { startRequest } from './RequestsPage';

export function CasesPage({ route }: PageProps) {
  const { cases } = useAppState();
  if (route.id === 'new') return <CaseForm initial={null} />;
  if (route.id) {
    const record = cases.find((c) => c.id === route.id);
    if (!record)
      return (
        <>
          <PageHeader title="Case not found" back={{ href: href('cases'), label: 'Cases' }} />
          <p>It may have been deleted from this browser.</p>
        </>
      );
    return route.query.get('edit') ? <CaseForm key={record.id} initial={record} /> : <CaseDetail record={record} />;
  }
  return <CaseList />;
}

function CaseList() {
  const state = useAppState();
  const [filter, setFilter] = useState('');
  const [showClosed, setShowClosed] = useState(false);
  const now = today();
  const rows = useMemo(() => {
    const term = filter.trim().toLowerCase();
    return state.cases
      .filter((c) => showClosed || c.status === 'active')
      .filter((c) => !term || [c.reference, c.matterType, c.certificateNumber].some((v) => v.toLowerCase().includes(term)))
      .sort((a, b) => a.reference.localeCompare(b.reference, 'en', { numeric: true }));
  }, [state.cases, filter, showClosed]);
  const closed = state.cases.filter((c) => c.status === 'closed').length;

  return (
    <>
      <PageHeader
        title="Cases"
        intro="One record per certificate. Logs, requests and deadlines can be linked to it."
        actions={
          <a className="btn btn-primary" href={href('cases', 'new')}>
            Add a case
          </a>
        }
      />
      {state.cases.length === 0 ? (
        <EmptyState title="No cases yet">
          <p>Add a case to calculate its billing deadlines and to check work logs against its certificate dates.</p>
        </EmptyState>
      ) : (
        <>
          <div className="toolbar">
            <Field label="Find a case">
              {(p) => <input {...p} type="search" value={filter} onChange={(e) => setFilter(e.target.value)} />}
            </Field>
            {closed > 0 && (
              <label className="check">
                <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
                Show closed cases ({closed})
              </label>
            )}
          </div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Cases">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Matter</th>
                  <th scope="col">Issued</th>
                  <th scope="col" className="num">Authorized</th>
                  <th scope="col" className="num">Used</th>
                  <th scope="col" className="num">Requested</th>
                  <th scope="col">Next deadline</th>
                  <th scope="col">Needs attention</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const links = linksFor(c.id, state);
                  const next = links.deadlines.filter((d) => !d.completedAt).sort(byDate)[0];
                  const attention = attentionFor(c, links, now);
                  return (
                    <tr key={c.id}>
                      <th scope="row">
                        <a className="reference-link" href={href('cases', c.id)}>{c.reference}</a>
                        {c.isDemo && <DemoTag />}
                        {c.status === 'closed' && <span className="sub">Closed</span>}
                      </th>
                      <td>
                        {c.matterType}
                        <span className="sub">{PRACTICE_AREA_LABEL[c.area]}</span>
                      </td>
                      <td className="nowrap">{formatDate(c.issueDate, 'short') || <span className="muted">Not set</span>}</td>
                      <td className="num">{c.authorizedHours === null ? <span className="muted">Not set</span> : formatHours(c.authorizedHours)}</td>
                      <td className="num">{c.hoursUsed === null ? <span className="muted">Not set</span> : formatHours(c.hoursUsed)}</td>
                      <td className="num">{formatHours(hoursRequested(links.requests))}</td>
                      <td>
                        {next ? (
                          <>
                            <span className="nowrap">{formatDate(next.date, 'short')}</span>
                            <span className="sub">{next.title}</span>
                          </>
                        ) : (
                          <span className="muted">None recorded</span>
                        )}
                      </td>
                      <td>
                        {attention.length ? (
                          <>
                            {attention[0]!.text}
                            {attention.length > 1 && <span className="sub">and {attention.length - 1} more</span>}
                          </>
                        ) : (
                          <span className="muted">Nothing</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="muted">
                      No case matches that search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

const TRAVEL_LABEL: Record<TravelAuthorization, string> = {
  unknown: 'Not recorded',
  authorized: 'Authorized on the certificate',
  'not-authorized': 'Not authorized',
};

function CaseForm({ initial }: { initial: CaseRecord | null }) {
  const { cases } = useAppState();
  const [draft, setDraft] = useState<CaseRecord>(() => initial ?? blankCase(newId()));
  const [errors, setErrors] = useState<CaseErrors>({});
  const set = <K extends keyof CaseRecord>(key: K, value: CaseRecord[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors(({ [key]: _fixed, ...rest }) => rest);
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateCase(draft, cases);
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    const record = { ...draft, reference: draft.reference.trim(), updatedAt: new Date().toISOString() };
    void store.put('cases', record);
    store.record(initial ? `Case ${record.reference} updated` : `Case ${record.reference} added`, href('cases', record.id), record.isDemo);
    go(href('cases', record.id));
  };

  const cancel = initial ? href('cases', initial.id) : href('cases');
  return (
    <>
      <PageHeader title={initial ? `Edit ${initial.reference}` : 'Add a case'} back={{ href: cancel, label: initial ? initial.reference : 'Cases' }} />
      <form className="form" onSubmit={save} noValidate>
        {Object.keys(errors).length > 0 && (
          <Notice tone="error" title="The case was not saved">
            Fix the fields marked below.
          </Notice>
        )}
        <fieldset>
          <legend>File</legend>
          <div className="field-grid">
            <Field label="File reference" hint="Your own file number. Avoid client names." error={errors.reference}>
              {(p) => <input {...p} type="text" required value={draft.reference} onChange={(e) => set('reference', e.target.value)} />}
            </Field>
            <Field label="Area of law">
              {(p) => (
                <select
                  {...p}
                  value={draft.area}
                  onChange={(e) => setDraft((d) => ({ ...d, area: e.target.value as PracticeArea, matterType: '' }))}
                >
                  {Object.entries(PRACTICE_AREA_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Matter type" error={errors.matterType}>
              {(p) => (
                <select {...p} required value={draft.matterType} onChange={(e) => set('matterType', e.target.value)}>
                  <option value="">Choose a matter type</option>
                  {MATTER_TYPES[draft.area].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Status">
              {(p) => (
                <select {...p} value={draft.status} onChange={(e) => set('status', e.target.value as CaseRecord['status'])}>
                  <option value="active">Active</option>
                  <option value="closed">Closed</option>
                </select>
              )}
            </Field>
          </div>
        </fieldset>
        <fieldset>
          <legend>Certificate</legend>
          <p className="fieldset-hint">Copy these from the certificate’s cover page. The issue date sets the billing deadlines and which tariff applies.</p>
          <div className="field-grid">
            <Field label="Certificate number (optional)">
              {(p) => <input {...p} type="text" value={draft.certificateNumber} onChange={(e) => set('certificateNumber', e.target.value)} />}
            </Field>
            <Field label="Issue date" error={errors.issueDate}>
              {(p) => <DateInput {...p} value={draft.issueDate} onChange={(v) => set('issueDate', v)} />}
            </Field>
            <Field label="Effective date" hint="Coverage starts here, not on the acknowledgement." error={errors.effectiveDate}>
              {(p) => <DateInput {...p} value={draft.effectiveDate} onChange={(v) => set('effectiveDate', v)} />}
            </Field>
            <Field label="Date you acknowledged it" error={errors.acknowledgedDate}>
              {(p) => <DateInput {...p} value={draft.acknowledgedDate} onChange={(v) => set('acknowledgedDate', v)} />}
            </Field>
            <Field label="Extended termination date" hint="Only if LAO approved an extension past three years." error={errors.extendedTerminationDate}>
              {(p) => <DateInput {...p} value={draft.extendedTerminationDate} onChange={(v) => set('extendedTerminationDate', v)} />}
            </Field>
            <Field label="Cancellation date" hint="Only if LAO cancelled the certificate." error={errors.cancellationDate}>
              {(p) => <DateInput {...p} value={draft.cancellationDate} onChange={(v) => set('cancellationDate', v)} />}
            </Field>
            <Field label="Travel">
              {(p) => (
                <select {...p} value={draft.travel} onChange={(e) => set('travel', e.target.value as TravelAuthorization)}>
                  {Object.entries(TRAVEL_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        </fieldset>
        <fieldset>
          <legend>Hours</legend>
          <div className="field-grid">
            <Field label="Authorized hours" hint="The total of every authorization on the certificate." error={errors.authorizedHours}>
              {(p) => <NumberInput {...p} value={draft.authorizedHours} onChange={(v) => set('authorizedHours', v)} />}
            </Field>
            <Field label="Hours used so far" hint="Billed and unbilled. Clerk and student hours count as one third." error={errors.hoursUsed}>
              {(p) => <NumberInput {...p} value={draft.hoursUsed} onChange={(v) => set('hoursUsed', v)} />}
            </Field>
          </div>
        </fieldset>
        <fieldset>
          <legend>Notes</legend>
          <Field label="Notes for your own use" wide>
            {(p) => <textarea {...p} rows={4} value={draft.notes} onChange={(e) => set('notes', e.target.value)} />}
          </Field>
        </fieldset>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            {initial ? 'Save changes' : 'Save case'}
          </button>
          <a className="btn" href={cancel}>
            Cancel
          </a>
        </div>
      </form>
    </>
  );
}

function CaseDetail({ record }: { record: CaseRecord }) {
  const state = useAppState();
  const links = linksFor(record.id, state);
  const attention = attentionFor(record, links, today());
  const remaining = hoursRemaining(record);
  const termination = caseTermination(record);
  const linkedCount = links.logs.length + links.requests.length + links.deadlines.length;
  const facts: [string, string][] = [
    ['Matter', `${record.matterType}, ${PRACTICE_AREA_LABEL[record.area].toLowerCase()}`],
    ['Certificate number', record.certificateNumber || 'Not set'],
    ['Issued', formatDate(record.issueDate) || 'Not set'],
    ['Effective', formatDate(record.effectiveDate) || 'Not set'],
    ['Acknowledged', formatDate(record.acknowledgedDate) || 'Not set'],
    [
      'Terminates',
      termination
        ? `${formatDate(termination)}${record.extendedTerminationDate ? ' (extended)' : ' (three years from issue)'}`
        : 'Needs an issue date',
    ],
    ...(record.cancellationDate ? [['Cancelled', formatDate(record.cancellationDate)] as [string, string]] : []),
    ['Travel', TRAVEL_LABEL[record.travel]],
  ];

  return (
    <>
      <PageHeader
        title={record.reference}
        back={{ href: href('cases'), label: 'Cases' }}
        intro={
          <>
            {record.status === 'closed' ? 'Closed' : 'Active'} {record.isDemo && <DemoTag />}
          </>
        }
        actions={
          <a className="btn" href={href('cases', record.id, { edit: '1' })}>
            Edit case
          </a>
        }
      />
      {attention.length > 0 && (
        <section className="block">
          <h2>Needs attention</h2>
          <ul className="attention">
            {attention.map((item) => (
              <li key={item.text} className={`attention-${item.severity}`}>
                {item.text}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="block case-facts">
        <div>
          <h2>Certificate</h2>
          <dl className="facts">
            {facts.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2>Hours</h2>
          <table className="data hours-table">
            <tbody>
              <tr>
                <th scope="row">Authorized</th>
                <td className="num">{formatHours(record.authorizedHours)}</td>
              </tr>
              <tr>
                <th scope="row">Used</th>
                <td className="num">{formatHours(record.hoursUsed)}</td>
              </tr>
              <tr>
                <th scope="row">{remaining !== null && remaining < 0 ? 'Over the authorization' : 'Remaining'}</th>
                <td className="num">{remaining === null ? 'Not known' : formatHours(Math.abs(remaining))}</td>
              </tr>
              <tr>
                <th scope="row">Additional hours requested</th>
                <td className="num">{formatHours(hoursRequested(links.requests))}</td>
              </tr>
            </tbody>
          </table>
          {record.notes && (
            <>
              <h2>Notes</h2>
              <p className="prose">{record.notes}</p>
            </>
          )}
        </div>
      </section>
      <section className="block">
        <h2>Deadlines</h2>
        <DeadlineRows deadlines={links.deadlines} showCase={false} empty="No deadlines tracked for this case yet." />
        <h3 className="sub-heading">LAO dates for this certificate</h3>
        <OfficialPanel record={record} />
      </section>
      <section className="block">
        <h2>Work logs</h2>
        <LogRows logs={links.logs} showCase={false} empty="No logs linked to this case." />
        <p className="more">
          <a className="btn btn-small" href={href('logs', null, { case: record.id })}>
            Upload a log for this case
          </a>
        </p>
      </section>
      <section className="block">
        <h2>Additional hours requests</h2>
        <RequestRows requests={links.requests} showCase={false} empty="No requests linked to this case." />
        <p className="more">
          <button type="button" className="btn btn-small" onClick={() => startRequest(record.id)}>
            Start a request for this case
          </button>
        </p>
      </section>
      <section className="block">
        <h2>Delete this case</h2>
        <DeleteCase record={record} linkedCount={linkedCount} />
      </section>
    </>
  );
}

function DeleteCase({ record, linkedCount }: { record: CaseRecord; linkedCount: number }) {
  const [asking, setAsking] = useState(false);
  const run = (linked: 'delete' | 'keep') => {
    void deleteCase(record, linked);
    store.record(`Case ${record.reference} deleted`, null, record.isDemo);
    go(href('cases'));
  };
  if (!asking)
    return (
      <button type="button" className="btn btn-danger" onClick={() => setAsking(true)}>
        Delete case
      </button>
    );
  return (
    <div className="confirm" role="group" aria-label={`Delete ${record.reference}`}>
      <span className="confirm-message" role="status">
        {linkedCount > 0
          ? `${record.reference} has ${linkedCount} linked ${linkedCount === 1 ? 'record' : 'records'}. This can’t be undone.`
          : `Delete ${record.reference}? This can’t be undone.`}
      </span>
      {linkedCount > 0 ? (
        <>
          <button type="button" className="btn btn-danger btn-small" onClick={() => run('keep')}>
            Delete the case, keep linked records
          </button>
          <button type="button" className="btn btn-danger btn-small" onClick={() => run('delete')}>
            Delete everything linked
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-danger btn-small" onClick={() => run('delete')}>
          Delete case
        </button>
      )}
      <button type="button" className="btn btn-small" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </div>
  );
}
