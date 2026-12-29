import { useId, useState } from 'react';
import { ExternalLink } from '../../components/ui';
import { billingPeriods, terminationDate } from '../../deadlines/billing';
import { addMonths, formatDate, parseISO, today } from '../../deadlines/dates';
import { LAO } from '../../rules/links';
import { step } from '../useReveal';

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
      <div className="wrap">
        <div className="deadlines-head">
          <h2 data-reveal>One date on the certificate sets the rest.</h2>
          <div>
            <p data-reveal style={step(1)}>
              Each year of a certificate has its own cut-off, six months after the anniversary. Miss it and the account is
              not eligible for payment. Enter an issue date to see where the cut-offs fall.
            </p>
            <p className="date-try" data-reveal style={step(2)}>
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
        </div>
        <div aria-live="polite">
          {valid ? (
            <ol className="timeline">
              <li data-reveal>
                <span className="timeline-date">{formatDate(issued)}</span>
                <span className="timeline-what">Certificate issued</span>
              </li>
              {periods.map((period, i) => (
                <li
                  key={period.number}
                  className={
                    period.deadline < now ? 'is-deadline is-past' : period.deadline === nextDeadline ? 'is-deadline is-next' : 'is-deadline'
                  }
                  data-reveal
                  style={step(i + 1)}
                >
                  <span className="timeline-date">{formatDate(period.deadline)}</span>
                  <span className="timeline-what">
                    {ORDINAL[i]} billing deadline
                    <small>
                      Work from {formatDate(period.from, 'short')} up to the {formatDate(period.anniversary, 'short')}{' '}
                      anniversary
                    </small>
                    {period.deadline < now && <small className="timeline-past">Already past</small>}
                    {period.deadline === nextDeadline && <small className="timeline-next">Next to come</small>}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="timeline-empty">Enter a full date to see the deadlines.</p>
          )}
        </div>
        <p className="deadlines-foot" data-reveal>
          Calculated from{' '}
          <ExternalLink href={LAO.rules}>s. 64(4) of the Legal Aid Services Rules</ExternalLink>. A standard certificate
          ends three years after issue{valid ? ` (${formatDate(terminationDate(issued))} here)` : ''}. LAO prints the
          deadlines on each certificate’s cover page, so the workspace asks you to confirm every official date against
          it, and lets you add your own.
        </p>
      </div>
    </section>
  );
}
