import { ExternalLink } from '../../components/ui';
import { LAO } from '../../rules/links';
import { inMinutes, worth } from '../../rules/rates';
import { step } from '../useReveal';

const LINES = [
  {
    date: 'Mar 9',
    text: 'Letter to counsel',
    hours: 0.4,
    note: 'Which lawyer? About what? LAO lists “letter to counsel” as too vague, and wants a reason when a letter takes more than 0.1.',
    source: 'LAO billing tips',
    href: LAO.familyTips,
  },
  {
    date: 'Mar 11',
    text: 'Draft responding affidavit',
    hours: 1.8,
    note: 'Anything that takes half an hour or longer needs a start and end time. This has neither.',
    source: 'Legal Aid Services Rules, s. 63',
    href: LAO.rules,
  },
  {
    date: 'Mar 16',
    text: 'Trial prep',
    hours: 3.5,
    note: 'LAO lists “trial prep” as too vague as well. Say what you prepared.',
    source: 'LAO billing tips',
    href: LAO.familyTips,
  },
  {
    date: 'Mar 20',
    text: 'Attend court, 9:30 to 4:00',
    hours: 6.5,
    note: 'What was the hearing? Did you stop for lunch? If you don’t say, LAO takes off at least half an hour.',
    source: 'LAO billing tips',
    href: LAO.familyTips,
  },
];

export const TOTAL = LINES.reduce((sum, line) => sum + line.hours, 0);

export function Problem() {
  return (
    <section className="problem" id="problem">
      <div className="wrap">
        <div className="problem-head">
          <h2 data-reveal>Four ordinary entries, and what’s wrong with them</h2>
          <p>
            These add up to {TOTAL.toFixed(1)} hours, or {worth(TOTAL)} at the same rate. The lawyer did the work. LAO can still
            question all four, because of how they’re written.
          </p>
        </div>
        <figure className="sheet" data-reveal>
          <figcaption>
            <span>Work log, March</span>
            <span className="demo-tag">Made-up example</span>
          </figcaption>
          <ol>
            {LINES.map((line, i) => (
              <li key={line.text}>
                <span className="sheet-date">{line.date}</span>
                <span className="sheet-text">{line.text}</span>
                <span className="sheet-hours">
                  {line.hours.toFixed(1)}
                  <small>{inMinutes(line.hours).replace('minutes', 'min')}</small>
                </span>
                <span className="sheet-note" data-reveal style={step(i)}>
                  {line.note} <ExternalLink href={line.href}>{line.source}</ExternalLink>
                </span>
              </li>
            ))}
          </ol>
        </figure>
        <div className="problem-foot">
          <blockquote>
            <p>“Incomplete or vague dockets may result in payment reduction or a recovery following an audit.”</p>
            <footer>
              Legal Aid Ontario, <ExternalLink href={LAO.dockets}>Dockets</ExternalLink>
            </footer>
          </blockquote>
          <dl className="words" aria-label="Words used on this page">
            <div>
              <dt>Docket</dt>
              <dd>Another word for the log, or one line in it.</dd>
            </div>
            <div>
              <dt>Certificate</dt>
              <dd>What LAO issues when it agrees to cover a client’s case. It says how many hours LAO will pay for.</dd>
            </div>
            <div>
              <dt>Recovery</dt>
              <dd>LAO taking back money it has already paid.</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
