import { ExternalLink } from '../../components/ui';
import { LAO } from '../../rules/links';
import { step } from '../useReveal';

/** All three come from LAO's billing tips for family lawyers, linked under the list. */
const LINES = [
  { text: 'Letter to counsel', hours: '0.4', note: 'Which lawyer? About what?' },
  { text: 'Trial prep', hours: '3.5', note: 'What did you prepare?' },
  { text: 'Attend court, 9:30 to 4:00', hours: '6.5', note: 'Did you stop for lunch?' },
];

export function Problem() {
  return (
    <section className="problem" id="problem">
      <div className="wrap problem-grid">
        <div>
          <h2 data-reveal>Entries like these can cost you money</h2>
          <p>
            <ExternalLink href={LAO.dockets}>LAO says</ExternalLink> incomplete or vague entries “may result in payment reduction
            or a recovery following an audit.”
          </p>
        </div>
        <div>
          <ol className="entries-plain" aria-label="Example entries">
            {LINES.map((line, i) => (
              <li key={line.text}>
                <span>{line.text}</span>
                <span className="entry-hours">{line.hours}</span>
                <span className="entry-note" data-reveal style={step(i)}>
                  {line.note}
                </span>
              </li>
            ))}
          </ol>
          <p className="quiet">
            Made-up entries, based on <ExternalLink href={LAO.familyTips}>LAO’s billing tips</ExternalLink>.
          </p>
        </div>
      </div>
    </section>
  );
}
