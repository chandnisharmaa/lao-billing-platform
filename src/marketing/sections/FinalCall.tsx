import { TryButton, WORKSPACE_URL } from '../TryButton';

export function FinalCall() {
  return (
    <section className="final">
      <div className="wrap final-grid">
        <div>
          <h2 data-reveal>Try it on your next bill</h2>
          <p className="actions">
            <TryButton large />
            <a href={`${WORKSPACE_URL}#/dashboard?demo=1`}>Look around with sample data</a>
          </p>
          <p className="final-phone">
            It works on your phone too. Open Tenths in your phone’s browser and choose Add to Home Screen to use it like any other app.
          </p>
        </div>
        <img
          data-reveal
          src="./shots/phone-log.webp"
          width="780"
          height="1500"
          loading="lazy"
          alt="Tenths on a phone: a work log open for review, with a flagged entry, the reason for the flag and a suggested rewrite."
        />
      </div>
    </section>
  );
}
