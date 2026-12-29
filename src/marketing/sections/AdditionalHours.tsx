import { ExternalLink, TextWithBlanks } from '../../components/ui';
import { LAO } from '../../rules/links';
import { step } from '../useReveal';

export function AdditionalHours() {
  return (
    <section className="hours" id="hours">
      <div className="wrap hours-grid">
        <figure className="page" data-reveal>
          <figcaption>
            <span>Draft request</span>
            <span className="demo-tag">Demonstration data</span>
          </figcaption>
          <div className="page-body">
            <h3 data-reveal style={step(1)}>Why the authorized hours were not enough</h3>
            <p data-reveal style={step(2)}>
              The certificate authorizes 31.0 hours. 38.6 hours have been recorded, which is 7.6 hours more than the
              authorization.
            </p>
            <h3 data-reveal style={step(3)}>What increased the workload</h3>
            <p data-reveal style={step(4)}>
              <strong>Disclosure.</strong> Third-party records arrived in two parts after the first conference.{' '}
              <TextWithBlanks text="[fill in: volume of the disclosure, for example number of pages]" />
            </p>
            <p data-reveal style={step(5)}>
              <strong>Self-employed payor.</strong>{' '}
              <TextWithBlanks text="[fill in: how this affected the work on this file]" />
            </p>
            <p className="page-status" data-reveal style={step(6)}>
              2 blanks left to complete. Approval is locked until every section has been read.
            </p>
          </div>
        </figure>
        <div className="hours-text">
          <h2 data-reveal>When the file outgrows the certificate, say why.</h2>
          <p data-reveal style={step(1)}>
            LAO puts the onus on you, and it is direct about what falls short: “Simply indicating one of the guidelines has
            been met is not sufficient.” (<ExternalLink href={LAO.tariffHandbook}>Tariff and Billing Handbook, s. 2.9.5</ExternalLink>
            )
          </p>
          <p data-reveal style={step(2)}>
            Answer questions about the hours, the complexity, what changed and what is left. Your answers become a
            structured draft in the order LAO asks for them.
          </p>
          <p data-reveal style={step(3)}>
            Where something is missing, the draft shows a blank. It never fills the gap for you, and it can’t be exported
            until you have read and approved every section.
          </p>
        </div>
      </div>
    </section>
  );
}
