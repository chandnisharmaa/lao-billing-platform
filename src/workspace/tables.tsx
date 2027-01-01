import { useOpenFlags } from '../analysis/useReviews';
import { formatHours } from '../cases/cases';
import { DataTable, type Column } from '../components/DataTable';
import { DemoTag } from '../components/ui';
import { daysBetween, describeDistance, formatDate, formatDateTime, today } from '../deadlines/dates';
import { byDate, DEADLINE_STATE_LABEL, deadlineState } from '../deadlines/status';
import type { Deadline, HoursRequest, WorkLog } from '../domain/types';
import { useAppState } from '../persistence/useStore';
import { REQUEST_STATUS_LABEL, ROUTE_LABEL } from '../requests/status';
import { plural } from './format';
import { href } from './router';

export const LOG_STATUS_LABEL: Record<WorkLog['status'], string> = {
  awaiting: 'Not reviewed yet',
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
  ) : (
    <span className="muted">No case</span>
  );
}

export function DeadlineRows({ deadlines, showCase = true, brief = false, empty }: { deadlines: Deadline[]; showCase?: boolean; /** Leaves out detail that the deadlines page shows. */ brief?: boolean; empty: string }) {
  const now = today();
  if (!deadlines.length) return <p className="muted">{empty}</p>;
  const rows = [...deadlines.filter((d) => !d.completedAt).sort(byDate), ...deadlines.filter((d) => d.completedAt).sort(byDate)];
  const columns: Column<Deadline>[] = [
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
          {!brief && d.origin === 'official' && !d.confirmed && <span className="sub">Not checked against the certificate yet</span>}
        </>
      ),
    },
    ...(showCase ? [{ head: 'Case', cell: (d) => <CaseLink id={d.caseId} /> } satisfies Column<Deadline>] : []),
    {
      head: 'Status',
      cell: (d) => <span className={`status status-${deadlineState(d, now)}`}>{DEADLINE_STATE_LABEL[deadlineState(d, now)]}</span>,
    },
  ];
  return <DataTable label="Deadlines" columns={columns} rows={rows} rowKey={(d) => d.id} />;
}

export function LogRows({ logs, showCase = true, empty }: { logs: WorkLog[]; showCase?: boolean; empty: string }) {
  const flags = useOpenFlags();
  if (!logs.length) return <p className="muted">{empty}</p>;
  const rows = [...logs].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  const columns: Column<WorkLog>[] = [
    {
      head: 'Log',
      title: true,
      cell: (log) => (
        <>
          <a href={href('logs', log.id)}>{log.name}</a>
          {log.isDemo && <DemoTag />}
        </>
      ),
    },
    ...(showCase ? [{ head: 'Case', cell: (log) => <CaseLink id={log.caseId} /> } satisfies Column<WorkLog>] : []),
    { head: 'Uploaded', nowrap: true, phone: 'hide', cell: (log) => formatDateTime(log.uploadedAt) },
    { head: 'Entries', num: true, phone: 'label', cell: (log) => log.entries.length },
    {
      head: 'To look at',
      phone: 'label',
      cell: (log) => {
        const open = flags.get(log.id);
        if (!open?.total) return <span className="muted">Nothing</span>;
        return [open.conflict ? plural(open.conflict, 'confirmed', 'confirmed') : '', open.concern ? plural(open.concern, 'possible', 'possible') : '', open.suggestion ? plural(open.suggestion, 'suggestion') : '']
          .filter(Boolean)
          .join(', ');
      },
    },
    { head: 'Status', cell: (log) => <span className={`status status-${log.status}`}>{LOG_STATUS_LABEL[log.status]}</span> },
  ];
  return <DataTable label="Work logs" columns={columns} rows={rows} rowKey={(l) => l.id} />;
}

export function RequestRows({ requests, showCase = true, empty }: { requests: HoursRequest[]; showCase?: boolean; empty: string }) {
  if (!requests.length) return <p className="muted">{empty}</p>;
  const rows = [...requests].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const columns: Column<HoursRequest>[] = [
    {
      head: 'Request',
      title: true,
      cell: (r) => (
        <>
          <a href={href('requests', r.id)}>{r.title}</a>
          {r.isDemo && <DemoTag />}
        </>
      ),
    },
    ...(showCase ? [{ head: 'Case', cell: (r) => <CaseLink id={r.caseId} /> } satisfies Column<HoursRequest>] : []),
    { head: 'Type', cell: (r) => ROUTE_LABEL[r.answers.route] },
    { head: 'Hours asked for', num: true, phone: 'label', cell: (r) => formatHours(r.answers.hoursRequested) },
    { head: 'Status', cell: (r) => <span className={`status status-${r.status}`}>{REQUEST_STATUS_LABEL[r.status]}</span> },
  ];
  return <DataTable label="Additional hours requests" columns={columns} rows={rows} rowKey={(r) => r.id} />;
}
