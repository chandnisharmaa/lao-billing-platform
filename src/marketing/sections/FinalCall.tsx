import { step } from '../useReveal';
import { WORKSPACE_URL } from '../MarketingPage';

export function FinalCall() {
  return (
    <section className="final">
      <div className="wrap final-grid">
        <h2 data-reveal>Check one log before your next account goes in.</h2>
        <p data-reveal style={step(1)}>
          <a className="btn btn-primary btn-large" href={WORKSPACE_URL}>
            Explore the platform
          </a>
          <span>Open it with your own log, or load the demonstration file first.</span>
        </p>
      </div>
    </section>
  );
}
