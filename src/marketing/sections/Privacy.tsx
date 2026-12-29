import { step } from '../useReveal';

export function Privacy() {
  return (
    <section className="privacy" id="privacy">
      <div className="wrap privacy-grid">
        <h2 data-reveal>Your client’s file stays in your browser.</h2>
        <div className="privacy-text">
          <p data-reveal style={step(1)}>
            Tenths reads, checks and stores your documents inside your own browser. There is no server receiving them, no
            outside service analysing them, and no tracking on this site. The page is built so that your browser refuses to
            send its data anywhere else.
          </p>
          <p data-reveal style={step(2)}>
            You can delete one log, one case, or everything, whenever you like.
          </p>
        </div>
        <div className="privacy-limits">
          <h3 data-reveal>What that does not cover</h3>
          <ul>
            <li data-reveal style={step(1)}>
              Saved work is not encrypted by this tool. Anyone who can use your browser profile can open it.
            </li>
            <li data-reveal style={step(2)}>
              Clearing your browser’s site data deletes your work. Keep a backup file; the workspace can make one.
            </li>
            <li data-reveal style={step(3)}>
              Scanned PDFs are pictures of text and can’t be read here. You will be told when a file is one.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
