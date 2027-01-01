export function Privacy() {
  return (
    <section className="privacy" id="privacy">
      <div className="wrap privacy-grid">
        <div>
          <h2 data-reveal>Your client’s file stays with you</h2>
          <p>
            Owed opens your log in your browser and saves it on your device. It isn’t sent to us, to LAO or to an AI service. We
            also set the page so your browser refuses to send anything to another site.
          </p>
          <p>
            There’s no account, no cookies and no tracking. GitHub hosts the site and records the IP addresses of visitors, as
            most hosts do. Our <a href="./privacy/">privacy policy</a> explains all of it on one page.
          </p>
        </div>
        <div className="privacy-limits">
          <h3>What you still need to look after</h3>
          <ul>
            <li>Your saved work isn’t encrypted. Anyone who can use your browser can open it, so lock your device.</li>
            <li>If you clear your browsing data, your work goes too. You can save a backup file in Settings.</li>
            <li>You can delete one log, one case or everything, whenever you want.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}
