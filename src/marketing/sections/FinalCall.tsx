import { WORKSPACE_URL } from '../MarketingPage';

export function FinalCall() {
  return (
    <section className="final">
      <div className="wrap final-grid">
        <div className="final-text">
          <h2 data-reveal>Try it on the log you were about to send</h2>
          <p>
            It’s free. If you’d like to look around first, Owed comes with three made-up cases you can open and delete.
          </p>
          <p className="hero-actions">
            <a className="btn btn-primary btn-large" href={WORKSPACE_URL}>
              Explore the platform
            </a>
            <a href={`${WORKSPACE_URL}#/dashboard?demo=1`}>Look around with sample data</a>
          </p>
          <h3>Put it on your phone</h3>
          <p>
            You don’t need an app store. Open Owed in Safari or Chrome on your phone, open the share menu or the three-dot menu, and
            choose Add to Home Screen. After that it opens like any other app, even without a connection.
          </p>
        </div>
        <div className="phones" data-reveal>
          <img src="./shots/phone-home.webp" width="780" height="1500" loading="lazy" alt="Owed on a phone: the dashboard, with counts of open cases, logs to review and deadlines, and a row of buttons along the bottom." />
          <img src="./shots/phone-log.webp" width="780" height="1500" loading="lazy" alt="Owed on a phone: a work log open for review, with a flagged entry, the reason for the flag and a suggested rewrite." />
        </div>
      </div>
    </section>
  );
}
