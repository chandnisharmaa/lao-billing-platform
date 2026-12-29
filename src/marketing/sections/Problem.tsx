import { ExternalLink } from '../../components/ui';
import { LAO } from '../../rules/links';
import { step } from '../useReveal';

const EXAMPLES = [
  {
    line: 'Trial prep',
    amount: '3.5',
    problem:
      'LAO’s billing tips for family lawyers name “trial prep” as a description that is not enough. The work may have been careful and necessary. The entry gives nobody a way to see that.',
    source: 'Billing tips for family lawyers',
    href: LAO.familyTips,
  },
  {
    line: 'Draft responding affidavit',
    amount: '1.8',
    problem:
      'Any service of half an hour or more needs a start and end time. Without them the record does not meet LAO’s rules, however good the affidavit was.',
    source: 'Legal Aid Services Rules, s. 63(1)(a)(iii)',
    href: LAO.rules,
  },
  {
    line: 'Attend court, 9:30 to 4:00',
    amount: '6.5',
    problem:
      'No mention of what the appearance was, and no lunch recess. LAO says it will deduct at least half an hour from court time when a docket does not account for lunch.',
    source: 'Billing tips for family lawyers',
    href: LAO.familyTips,
  },
  {
    line: 'Certificate issued February 5, 2025. First account sent August 20, 2026.',
    amount: 'Late',
    problem:
      'The first deadline was August 5, 2026. An account that arrives after it is not eligible for payment unless LAO approves an extension.',
    source: 'Legal Aid Services Rules, s. 64(4) and (7)',
    href: LAO.rules,
  },
];

export function Problem() {
  return (
    <section className="problem">
      <div className="wrap problem-grid">
        <div className="problem-head">
          <h2 data-reveal>The work was done. The docket doesn’t show it.</h2>
          <p data-reveal style={step(1)}>
            Most billing trouble starts small: a description written in a hurry, a time nobody noted, an anniversary date
            that passed on a trial day.
          </p>
        </div>
        <ol className="ledger">
          {EXAMPLES.map((example, i) => (
            <li key={example.line} data-reveal style={step(i % 2)}>
              <p className="ledger-line">
                <span>{example.line}</span>
                <span className="ledger-amount">{example.amount}</span>
              </p>
              <p className="ledger-problem">{example.problem}</p>
              <p className="ledger-source">
                <ExternalLink href={example.href}>{example.source}</ExternalLink>
              </p>
            </li>
          ))}
        </ol>
        <blockquote className="lao-quote">
          <p data-reveal>“Incomplete or vague dockets may result in payment reduction or a recovery following an audit.”</p>
          <footer data-reveal style={step(1)}>
            Legal Aid Ontario, <ExternalLink href={LAO.dockets}>Dockets</ExternalLink>
          </footer>
        </blockquote>
      </div>
    </section>
  );
}
