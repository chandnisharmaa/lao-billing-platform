import { useOpenFlags } from '../analysis/useReviews';
import { formatHours } from '../cases/cases';
import { DemoTag } from '../components/ui';
import { daysBetween, describeDistance, formatDate, formatDateTime, today } from '../deadlines/dates';
import { byDate, DEADLINE_STATE_LABEL, deadlineState } from '../deadlines/status';
import type { Deadline, HoursRequest, WorkLog } from '../domain/types';
import { useAppState } from '../persistence/useStore';
import { REQUEST_STATUS_LABEL, ROUTE_LABEL } from '../requests/status';
import { href } from './router';

export const LOG_STATUS_LABEL: Record<WorkLog['status'], string> = {
  awaiting: 'Awaiting review',
  'in-review': 'In review',
  reviewed: 'Reviewed',
};

export function CaseLink({ id }: { id: string | null }) {
  const { cases } = useAppState();
  const record = id ? cases.find((c) => c.id === id) : undefined;
  return record ? (
    <a className="reference-link" href={href('cases', record.id)}>
      {record.reference}
    </a>
  ) : <span className="muted">Not linked</span>;
}

export function DeadlineRows({ deadlines, showCase = true, empty }: { deadlines: Deadline[]; showCase?: boolean; empty: string }) {
  const now = today();
  if (!deadlines.length) return <p className="muted">{empty}</p>;
  const open = deadlines.filter((d) => !d.completedAt).sort(byDate);
  const done = deadlines.filter((d) => d.completedAt).sort(byDate);
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Deadlines">
      <table className="data">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Deadline</th>
            {showCase && <th scope="col">Case</th>}
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {[...open, ...done].map((d) => {
            const state = deadlineState(d, now);
            return (
              <tr key={d.id}>
                <td className="nowrap">
                  {formatDate(d.date, 'short')}
                  {state !== 'done' && <span className="sub">{describeDistance(daysBetween(now, d.date))}</span>}
                </td>
                <th scope="row">
                  {d.title}
                  {d.isDemo && <DemoTag />}
                  {d.origin === 'official' && !d.confirmed && <span className="sub">Not yet confirmed against the certificate</span>}
                </th>
                {showCase && (
                  <td>
                    <CaseLink id={d.caseId} />
                  </td>
                )}
                <td>
                  <span className={`status status-${state}`}>{DEADLINE_STATE_LABEL[state]}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function LogRows({ logs, showCase = true, empty }: { logs: WorkLog[]; showCase?: boolean; empty: string }) {
  const flags = useOpenFlags();
  if (!logs.length) return <p className="muted">{empty}</p>;
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Work logs">
      <table className="data">
        <thead>
          <tr>
            <th scope="col">Log</th>
            {showCase && <th scope="col">Case</th>}
            <th scope="col">Uploaded</th>
            <th scope="col" className="num">Entries</th>
            <th scope="col" className="num">Confirmed</th>
            <th scope="col" className="num">Potential</th>
            <th scope="col" className="num">Suggestions</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {[...logs]
            .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
            .map((log) => (
              <tr key={log.id}>
                <th scope="row">
                  <a href={href('logs', log.id)}>{log.name}</a>
                  {log.isDemo && <DemoTag />}
                </th>
                {showCase && (
                  <td>
                    <CaseLink id={log.caseId} />
                  </td>
                )}
                <td className="nowrap">{formatDateTime(log.uploadedAt)}</td>
                <td className="num">{log.entries.length}</td>
                <td className="num">{flags.get(log.id)?.conflict ?? 0}</td>
                <td className="num">{flags.get(log.id)?.concern ?? 0}</td>
                <td className="num">{flags.get(log.id)?.suggestion ?? 0}</td>
                <td>
                  <span className={`status status-${log.status}`}>{LOG_STATUS_LABEL[log.status]}</span>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

export function RequestRows({ requests, showCase = true, empty }: { requests: HoursRequest[]; showCase?: boolean; empty: string }) {
  if (!requests.length) return <p className="muted">{empty}</p>;
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Additional hours requests">
      <table className="data">
        <thead>
          <tr>
            <th scope="col">Request</th>
            {showCase && <th scope="col">Case</th>}
            <th scope="col">Type</th>
            <th scope="col" className="num">Hours</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {[...requests]
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  <a href={href('requests', r.id)}>{r.title}</a>
                  {r.isDemo && <DemoTag />}
                </th>
                {showCase && (
                  <td>
                    <CaseLink id={r.caseId} />
                  </td>
                )}
                <td>{ROUTE_LABEL[r.answers.route]}</td>
                <td className="num">{formatHours(r.answers.hoursRequested)}</td>
                <td>
                  <span className={`status status-${r.status}`}>{REQUEST_STATUS_LABEL[r.status]}</span>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
