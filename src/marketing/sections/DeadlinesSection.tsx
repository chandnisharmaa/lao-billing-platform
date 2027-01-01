import { useId, useState } from 'react';
import { ExternalLink } from '../../components/ui';
import { billingPeriods, terminationDate } from '../../deadlines/billing';
import { addMonths, formatDate, parseISO, today } from '../../deadlines/dates';
import { LAO } from '../../rules/links';

const ORDINAL = ['First', 'Second', 'Third'];

export function DeadlinesSection() {
  const now = today();
  const [issued, setIssued] = useState(() => addMonths(now, -11));
  const inputId = useId();
  const valid = parseISO(issued) !== null;
  const periods = valid ? billingPeriods(issued) : [];
  const nextDeadline = periods.find((p) => p.deadline >= now)?.deadline;
  return (
    <section className="deadlines" id="deadlines">
      <div className="wrap deadlines-grid">
        <div className="deadlines-text">
          <h2 data-reveal>When is the bill due?</h2>
          <p>
            LAO counts in years from the date on the certificate. Work from each year has to be billed within six months of that
            year ending. If the bill is late, LAO won’t pay it unless it agrees to an extension.
          </p>
          <p>Put in the date on a certificate and Owed will work out the rest.</p>
          <p className="date-try">
            <label htmlFor={inputId}>Certificate issue date</label>
            <input
              id={inputId}
              type="date"
              value={issued}
              min="2015-01-01"
              max="2100-12-31"
              onChange={(event) => setIssued(event.target.value)}
            />
          </p>
        </div>
        <div className="deadlines-answer" aria-live="polite" data-reveal>
          {valid ? (
            <table>
              <caption>Bills due for a certificate issued {formatDate(issued)}</caption>
              <thead>
                <tr>
                  <th scope="col">Bill</th>
                  <th scope="col">For work done</th>
                  <th scope="col">Due</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((period, i) => (
                  <tr key={period.number} className={period.deadline < now ? 'is-past' : period.deadline === nextDeadline ? 'is-next' : undefined}>
                    <th scope="row">{ORDINAL[i]}</th>
                    <td>
                      {formatDate(period.from, 'short')} up to {formatDate(period.anniversary, 'short')}
                    </td>
                    <td>
                      <strong>{formatDate(period.deadline)}</strong>
                      {period.deadline < now && <small>Already past</small>}
                      {period.deadline === nextDeadline && <small>Next one due</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="deadlines-empty">Enter a full date to see the deadlines.</p>
          )}
          <p className="deadlines-foot">
            From <ExternalLink href={LAO.rules}>s. 64 of the Legal Aid Services Rules</ExternalLink>. A standard certificate ends
            three years after it’s issued{valid ? `, here on ${formatDate(terminationDate(issued))}` : ''}. LAO prints the real
            deadlines on the cover page of each certificate, so check them there.
          </p>
        </div>
      </div>
    </section>
  );
}
