import { WORKSPACE_URL } from '../MarketingPage';
import { HourDial } from './HourDial';

export function Hero() {
  return (
    <section className="hero">
      <div className="wrap hero-grid">
        <div className="hero-text">
          <h1>Your work deserves to be paid for.</h1>
          <p className="lede">
            When you take a legal aid case in Ontario, you keep a log of what you did and how long it took. That log is what backs
            up your bill. If an entry is vague or missing something, Legal Aid Ontario (LAO) can pay you less or ask for money
            back.
          </p>
          <p className="lede">Owed reads your log before LAO does and shows you which entries to fix.</p>
          <p className="hero-actions">
            <a className="btn btn-primary btn-large" href={WORKSPACE_URL}>
              Explore the platform
            </a>
            <a href={`${WORKSPACE_URL}#/dashboard?demo=1`}>Look around with sample data</a>
          </p>
          <p className="hero-note">Free, with no account. Works on your phone and your computer.</p>
        </div>
        <HourDial />
      </div>
    </section>
  );
}
