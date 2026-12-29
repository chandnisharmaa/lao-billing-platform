import { DemoTag } from '../../../components/ui';
import { formatDate } from '../../../deadlines/dates';
import type { WorkLog } from '../../../domain/types';
import { formatTime } from '../../format';
import { PageHeader } from '../../PageHeader';
import { href, type Route } from '../../router';
import { OriginalDocument } from './OriginalDocument';

export function LogPage({ log, route }: { log: WorkLog; route: Route }) {
  const tab = route.query.get('view') === 'original' ? 'original' : 'entries';
  return (
    <>
      <PageHeader title={log.name} back={{ href: href('logs'), label: 'Review Work Log' }} intro={log.isDemo ? <DemoTag /> : undefined} />
      <nav className="tabs" aria-label="Log views">
        <a href={href('logs', log.id)} aria-current={tab === 'entries' ? 'page' : undefined}>
          Entries
        </a>
        <a href={href('logs', log.id, { view: 'original' })} aria-current={tab === 'original' ? 'page' : undefined}>
          Original document
        </a>
      </nav>
      {tab === 'original' ? (
        <OriginalDocument log={log} />
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Entries">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Who</th>
                <th scope="col">Start</th>
                <th scope="col">End</th>
                <th scope="col" className="num">Hours</th>
                <th scope="col">Description</th>
              </tr>
            </thead>
            <tbody>
              {log.entries.map(({ id, current }) => (
                <tr key={id}>
                  <td className="nowrap">{current.date ? formatDate(current.date, 'short') : 'Missing'}</td>
                  <td>{current.timekeeper}</td>
                  <td className="nowrap">{formatTime(current.start)}</td>
                  <td className="nowrap">{formatTime(current.end)}</td>
                  <td className="num">{current.hours}</td>
                  <td>{current.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
