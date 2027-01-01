import { useEffect } from 'react';
import { useOpenFlags } from '../../analysis/useReviews';
import { attentionFor, linksFor } from '../../cases/cases';
import { DataTable } from '../../components/DataTable';
import { EmptyState } from '../../components/ui';
import { formatDateTime, today } from '../../deadlines/dates';
import { loadDemo } from '../../demo/demo';
import { activeReminder, byDate, deadlineState } from '../../deadlines/status';
import { useAppState } from '../../persistence/useStore';
import { inProgress } from '../../requests/status';
import type { PageProps } from '../App';
import { PageHeader } from '../PageHeader';
import { plural } from '../format';
import { go, href } from '../router';
import { DeadlineRows, LogRows, RequestRows } from '../tables';

export function DashboardPage({ route }: PageProps) {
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
    attentionFor(c, linksFor(c.id, state), now)
      // Dates are already in the deadlines table beside this one.
      .filter((item) => item.severity === 'hours' || item.severity === 'setup')
      .map((item) => ({ ...item, reference: c.reference })),
  );
  // Suggestions are about wording. Only possible rule problems count as issues here.
  const issues = waiting.reduce((n, l) => n + (flags.get(l.id)?.conflict ?? 0) + (flags.get(l.id)?.concern ?? 0), 0);
  const isEmpty = !state.cases.length && !state.logs.length && !state.requests.length && !state.deadlines.length;

  // The website's "see it with sample data" link. It never touches work that is already here.
  const wantsDemo = route.query.get('demo') === '1';
  useEffect(() => {
    if (!wantsDemo) return;
    if (isEmpty) void loadDemo();
    go(href('dashboard'));
  }, [wantsDemo, isEmpty]);

  if (isEmpty)
    return (
      <>
        <PageHeader title="Dashboard" />
        <EmptyState title="Nothing here yet">
          <p>Start with a log you were about to bill. Whatever you add is saved on this device and nowhere else.</p>
          <p className="button-row">
            <a className="btn btn-primary" href={href('logs')}>
              Upload a work log
            </a>
            <a className="btn" href={href('cases', 'new')}>
              Add a case
            </a>
            <button type="button" className="btn" onClick={() => void loadDemo()}>
              Load demonstration data
            </button>
          </p>
          <p className="muted">The demonstration is three made-up cases. You can remove them in Settings.</p>
        </EmptyState>
      </>
    );

  const figures: [string, number, string][] = [
    ['Open cases', activeCases.length, href('cases')],
    ['Logs to review', waiting.length, href('logs')],
    ['Possible issues', issues, href('logs')],
    ['Hours requests', requests.length, href('requests')],
    ['Deadlines due or late', pressing.length, href('deadlines')],
  ];

  return (
    <>
      <PageHeader title="Dashboard" />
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
          <DeadlineRows deadlines={openDeadlines.slice(0, 4)} brief empty="No open deadlines." />
          {(openDeadlines.length > 4 || reminders > 0) && (
            <p className="more">
              <a href={href('deadlines')}>All {openDeadlines.length} open deadlines</a>
              {reminders > 0 && `, with ${plural(reminders, 'reminder')} for today`}
            </p>
          )}
        </section>
        <section className="block">
          <h2>Cases needing attention</h2>
          {attention.length ? (
            <DataTable
              label="Cases needing attention"
              rows={attention.slice(0, 8)}
              rowKey={(item) => item.caseId + item.text}
              columns={[
                {
                  head: 'Case',
                  title: true,
                  cell: (item) => (
                    <a className="reference-link" href={href('cases', item.caseId)}>
                      {item.reference}
                    </a>
                  ),
                },
                { head: 'Why', cell: (item) => <span className={`attention-${item.severity}`}>{item.text}</span> },
              ]}
            />
          ) : (
            <p className="muted">Nothing needs attention today.</p>
          )}
        </section>
      </div>
      <section className="block">
        <h2>Logs to review</h2>
        <LogRows logs={waiting} empty="No logs to review." />
      </section>
      <section className="block">
        <h2>Hours requests</h2>
        <RequestRows requests={requests} empty="No requests on the go." />
      </section>
      <section className="block">
        <h2>Recent activity</h2>
        {state.activity.length ? (
          <DataTable
            label="Recent activity"
            rows={state.activity.slice(0, 5)}
            rowKey={(item) => item.id}
            columns={[
              { head: 'When', nowrap: true, phone: 'end', cell: (item) => formatDateTime(item.at) },
              { head: 'What', title: true, cell: (item) => (item.link ? <a href={item.link}>{item.text}</a> : item.text) },
            ]}
          />
        ) : (
          <p className="muted">Nothing yet.</p>
        )}
      </section>
    </>
  );
}
