import { TextWithBlanks } from '../../components/ui';

export function AdditionalHours() {
  return (
    <section className="hours" id="hours">
      <div className="wrap split">
        <div>
          <h2 data-reveal>Need more hours?</h2>
          <p>
            LAO approves a set number of hours for each case. If you need more, you have to explain why. Tenths asks you the
            questions and puts your answers into a draft.
          </p>
          <p>Anything you skip stays blank. Tenths never makes up an answer.</p>
        </div>
        <figure data-reveal>
          <div className="page">
            <h3>Why the hours were not enough</h3>
            <p>The certificate authorizes 31.0 hours. 38.6 hours have been recorded.</p>
            <p>
              Third-party records arrived in two parts after the first conference.{' '}
              <TextWithBlanks text="[fill in: number of pages]" />
            </p>
          </div>
          <figcaption className="quiet">Made-up example</figcaption>
        </figure>
      </div>
    </section>
  );
}
