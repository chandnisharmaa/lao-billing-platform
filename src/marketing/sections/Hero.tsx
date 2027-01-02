import { TryButton } from '../TryButton';
import { HourDial } from './HourDial';

export function Hero() {
  return (
    <section className="hero">
      <div className="wrap hero-grid">
        <div className="hero-text">
          <h1>Your work deserves to be paid for.</h1>
          <p className="lede">
            Legal aid lawyers in Ontario keep a log of their work to back up their bills. If an entry is vague, Legal Aid Ontario
            (LAO) can pay less. Tenths helps you fix those entries before you send the bill.
          </p>
          <p className="actions">
            <TryButton large />
            <span className="quiet">Free. No account needed.</span>
          </p>
        </div>
        <HourDial />
      </div>
    </section>
  );
}
