import { useId, useState } from 'react';
import { ExternalLink } from '../../components/ui';
import { billingPeriods } from '../../deadlines/billing';
import { addMonths, formatDate, parseISO, today } from '../../deadlines/dates';
import { LAO } from '../../rules/links';

const YEAR = ['First', 'Second', 'Third'];

export function DeadlinesSection() {
  const now = today();
  const [issued, setIssued] = useState(() => addMonths(now, -11));
  const inputId = useId();
  const periods = parseISO(issued) ? billingPeriods(issued) : [];
  const nextDeadline = periods.find((p) => p.deadline >= now)?.deadline;
  return (
    <section className="deadlines" id="deadlines">
      <div className="wrap split">
        <div>
          <h2 data-reveal>When is the bill due?</h2>
          <p>LAO won’t pay a late bill unless it agrees to an extension. Put in the date LAO approved the case to see your dates.</p>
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
        <div className="due" aria-live="polite" data-reveal>
          {periods.length ? (
            <dl>
              {periods.map((period, i) => (
                <div key={period.number}>
                  <dt>{YEAR[i]} year’s work</dt>
                  <dd>
                    {formatDate(period.deadline)}
                    {period.deadline < now && <small className="is-past">Already past</small>}
                    {period.deadline === nextDeadline && <small className="is-next">Next one due</small>}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>Enter a full date to see the deadlines.</p>
          )}
          <p className="quiet">
            From <ExternalLink href={LAO.rules}>LAO’s rules</ExternalLink>. Check them against the cover page of the certificate.
          </p>
        </div>
      </div>
    </section>
  );
}
