import { useReview } from '../../../analysis/useReviews';
import { ConfirmButton, DemoTag, Field, Notice } from '../../../components/ui';
import { formatDateTime } from '../../../deadlines/dates';
import type { WorkLog } from '../../../domain/types';
import { deleteLog } from '../../../persistence/actions';
import { store } from '../../../persistence/store';
import { useAppState } from '../../../persistence/useStore';
import { plural } from '../../format';
import { PageHeader } from '../../PageHeader';
import { go, href, type Route } from '../../router';
import { LOG_STATUS_LABEL } from '../../tables';
import { ExportTab } from './ExportTab';
import { OriginalDocument } from './OriginalDocument';
import { ReviewTab } from './ReviewTab';

const TABS = [
  { id: 'review', label: 'Review' },
  { id: 'export', label: 'Export and finish' },
  { id: 'original', label: 'Original document' },
  { id: 'history', label: 'History' },
] as const;

export function LogPage({ log, route }: { log: WorkLog; route: Route }) {
  const { cases } = useAppState();
  const review = useReview(log);
  const tab = TABS.find((t) => t.id === route.query.get('view'))?.id ?? 'review';
  const change = (next: WorkLog) => void store.put('logs', next);

  return (
    <>
      <PageHeader
        title={log.name}
        back={{ href: href('logs'), label: 'Review Work Log' }}
        intro={
          <>
            <span className={`status status-${log.status}`}>{LOG_STATUS_LABEL[log.status]}</span> {log.isDemo && <DemoTag />}
          </>
        }
        actions={
          <div className="case-picker">
            <Field label="Case">
              {(p) => (
                <select
                  {...p}
                  value={log.caseId ?? ''}
                  onChange={(e) => {
                    const id = e.target.value || null;
                    const reference = cases.find((c) => c.id === id)?.reference;
                    change({
                      ...log,
                      caseId: id,
                      history: [...log.history, { at: new Date().toISOString(), entryId: null, text: reference ? `Linked to case ${reference}` : 'Unlinked from its case' }],
                    });
                  }}
                >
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
        }
      />
      <nav className="tabs" aria-label="Log views">
        {TABS.map((t) => (
          <a key={t.id} href={href('logs', log.id, t.id === 'review' ? undefined : { view: t.id })} aria-current={tab === t.id ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>
      {tab === 'review' && (
        <>
          {!log.caseId && (
            <Notice title="No case linked">
              Certificate dates, billing deadlines, travel and authorized hours can’t be checked until this log is linked to a case above.
            </Notice>
          )}
          <ReviewTab log={log} review={review} change={change} />
        </>
      )}
      {tab === 'export' && <ExportTab log={log} review={review} change={change} />}
      {tab === 'original' && <OriginalDocument log={log} />}
      {tab === 'history' && (
        <>
          {log.warnings.length > 0 && (
            <section className="block first">
              <h2>From the import</h2>
              <ul className="attention">
                {log.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </section>
          )}
          <section className="block first">
            <h2>Changes</h2>
            <div className="table-wrap" tabIndex={0} role="region" aria-label="History">
              <table className="data">
                <thead>
                  <tr>
                    <th scope="col">When</th>
                    <th scope="col">What</th>
                  </tr>
                </thead>
                <tbody>
                  {[...log.history].reverse().map((h, i) => (
                    <tr key={i}>
                      <td className="nowrap">{formatDateTime(h.at)}</td>
                      <td>{h.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="block">
            <h2>Delete this log</h2>
            <ConfirmButton
              label="Delete log"
              confirmLabel="Delete log"
              message={`Delete ${plural(log.entries.length, 'entry', 'entries')}, the review and the stored original? This can’t be undone.`}
              onConfirm={() => {
                void deleteLog(log.id);
                store.record(`Log “${log.name}” deleted`, null, log.isDemo);
                go(href('logs'));
              }}
            />
          </section>
        </>
      )}
    </>
  );
}
