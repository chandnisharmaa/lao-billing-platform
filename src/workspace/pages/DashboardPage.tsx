import { useOpenFlags } from '../../analysis/useReviews';
import { attentionFor, linksFor } from '../../cases/cases';
import { EmptyState, Notice } from '../../components/ui';
import { formatDateTime, today } from '../../deadlines/dates';
import { loadDemo } from '../../demo/demo';
import { activeReminder, byDate, deadlineState } from '../../deadlines/status';
import { useAppState } from '../../persistence/useStore';
import { inProgress } from '../../requests/status';
import type { PageProps } from '../App';
import { PageHeader } from '../PageHeader';
import { plural } from '../format';
import { href } from '../router';
import { DeadlineRows, LogRows, RequestRows } from '../tables';

export function DashboardPage(_: PageProps) {
  const state = useAppState();
  const now = today();
  const flags = useOpenFlags();
  const activeCases = state.cases.filter((c) => c.status === 'active');
  const waiting = state.logs.filter((l) => l.status !== 'reviewed');
  const requests = state.requests.filter(inProgress);
  const openDeadlines = state.deadlines.filter((d) => !d.completedAt).sort(byDate);
  const pressing = openDeadlines.filter((d) => deadlineState(d, now) !== 'upcoming');
  const reminders = openDeadlines.filter((d) => activeReminder(d, now) !== null).length;
  const attention = activeCases.flatMap((c) =>
    attentionFor(c, linksFor(c.id, state), now).map((item) => ({ ...item, reference: c.reference })),
  );
  // Suggestions are about wording. Only possible rule problems count as issues here.
  const issues = waiting.reduce((n, l) => n + (flags.get(l.id)?.conflict ?? 0) + (flags.get(l.id)?.concern ?? 0), 0);
  const isEmpty = !state.cases.length && !state.logs.length && !state.requests.length && !state.deadlines.length;

  if (isEmpty)
    return (
      <>
        <PageHeader title="Dashboard" />
        <EmptyState title="Nothing here yet">
          <p>Everything you add is saved in this browser and nowhere else.</p>
          <p>
            <a className="btn btn-primary" href={href('logs')}>
              Upload a work log
            </a>{' '}
            <a className="btn" href={href('cases', 'new')}>
              Add a case
            </a>{' '}
            <button type="button" className="btn" onClick={() => void loadDemo()}>
              Load demonstration data
            </button>
          </p>
          <p className="muted">The demonstration holds three invented cases. You can remove it in Settings.</p>
        </EmptyState>
      </>
    );

  const figures: [string, number, string][] = [
    ['Cases tracked', activeCases.length, href('cases')],
    ['Logs awaiting review', waiting.length, href('logs')],
    ['Potential issues to look at', issues, href('logs')],
    ['Requests in progress', requests.length, href('requests')],
    ['Deadlines due or overdue', pressing.length, href('deadlines')],
  ];

  return (
    <>
      <PageHeader title="Dashboard" />
      {reminders > 0 && (
        <Notice tone="caution">
          {plural(reminders, 'deadline reminder')} for today. <a href={href('deadlines')}>See {reminders === 1 ? 'it' : 'them'}</a>
        </Notice>
      )}
      <dl className="figures">
        {figures.map(([label, value, link]) => (
          <div key={label}>
            <dt>
              <a href={link}>{label}</a>
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="dash">
        <section className="block">
          <h2>Upcoming deadlines</h2>
          <DeadlineRows deadlines={openDeadlines.slice(0, 6)} empty="No open deadlines." />
          {openDeadlines.length > 6 && (
            <p className="more">
              <a href={href('deadlines')}>All {openDeadlines.length} open deadlines</a>
            </p>
          )}
        </section>
        <section className="block">
          <h2>Cases needing attention</h2>
          {attention.length ? (
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Cases needing attention">
              <table className="data">
                <thead>
                  <tr>
                    <th scope="col">Case</th>
                    <th scope="col">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {attention.slice(0, 8).map((item) => (
                    <tr key={item.caseId + item.text}>
                      <th scope="row">
                        <a className="reference-link" href={href('cases', item.caseId)}>{item.reference}</a>
                      </th>
                      <td className={`attention-${item.severity}`}>{item.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No case needs attention today.</p>
          )}
        </section>
      </div>
      <section className="block">
        <h2>Logs awaiting review</h2>
        <LogRows logs={waiting} empty="No logs are waiting." />
      </section>
      <section className="block">
        <h2>Requests in progress</h2>
        <RequestRows requests={requests} empty="No requests in progress." />
      </section>
      <section className="block">
        <h2>Recent activity</h2>
        {state.activity.length ? (
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Recent activity">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">What</th>
                </tr>
              </thead>
              <tbody>
                {state.activity.slice(0, 10).map((a) => (
                  <tr key={a.id}>
                    <td className="nowrap">{formatDateTime(a.at)}</td>
                    <td>{a.link ? <a href={a.link}>{a.text}</a> : a.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No activity recorded yet.</p>
        )}
      </section>
    </>
  );
}
