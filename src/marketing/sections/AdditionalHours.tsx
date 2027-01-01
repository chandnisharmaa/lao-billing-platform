import { ExternalLink, TextWithBlanks } from '../../components/ui';
import { LAO } from '../../rules/links';

export function AdditionalHours() {
  return (
    <section className="hours" id="hours">
      <div className="wrap hours-grid">
        <div className="hours-text">
          <h2 data-reveal>Asking LAO for more hours</h2>
          <p>
            A certificate covers a set number of hours. Some cases need more, and then you have to write to LAO and explain why.
            A short answer won’t do it. LAO’s handbook says “Simply indicating one of the guidelines has been met is not
            sufficient.” (<ExternalLink href={LAO.tariffHandbook}>s. 2.9.5</ExternalLink>)
          </p>
          <p>
            Owed asks you about the case: what made it harder, what changed, what’s left to do. It puts your answers in the order
            LAO asks for.
          </p>
          <p>
            If you skip a question, you get a yellow blank. Owed won’t make up an answer, and you can’t export the request until
            you’ve read it and approved it.
          </p>
        </div>
        <figure className="page" data-reveal>
          <figcaption>
            <span>Draft request for more hours</span>
            <span className="demo-tag">Made-up example</span>
          </figcaption>
          <div className="page-body">
            <h3>Why the authorized hours were not enough</h3>
            <p>
              The certificate authorizes 31.0 hours. 38.6 hours have been recorded, which is 7.6 hours more than the
              authorization.
            </p>
            <h3>What increased the workload</h3>
            <p>
              <strong>Disclosure.</strong> Third-party records arrived in two parts after the first conference.{' '}
              <TextWithBlanks text="[fill in: volume of the disclosure, for example number of pages]" />
            </p>
            <p>
              <strong>Self-employed payor.</strong> <TextWithBlanks text="[fill in: how this affected the work on this file]" />
            </p>
          </div>
        </figure>
      </div>
    </section>
  );
}
