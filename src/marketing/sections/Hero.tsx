import { step } from '../useReveal';
import { WORKSPACE_URL } from '../MarketingPage';

const ROWS = [
  { date: 'Mar 4', text: 'Prepare motion record, interim support motion', time: '3:40 – 4:20', hours: '0.7' },
  { date: 'Mar 9', text: 'Letter to counsel', time: '', hours: '0.4', flagged: true },
  { date: 'Mar 20', text: 'Attend motion for interim support; argued, decision reserved', time: '9:30 – 11:00', hours: '1.5' },
  { date: 'Mar 20', text: 'Draft order following motion', time: '2:00 – 2:36', hours: '0.6' },
];

export function Hero() {
  return (
    <section className="hero">
      <div className="wrap hero-grid">
        <h1 data-reveal>Your work deserves to be paid for.</h1>
        <div className="hero-text">
          <p className="lede" data-reveal style={step(1)}>
            Legal Aid Ontario looks to your dockets to support what you bill. Tenths checks each entry against LAO’s published billing rules
            before you submit, while you can still remember what the 0.4 was for.
          </p>
          <p data-reveal style={step(2)}>
            <a className="btn btn-primary btn-large" href={WORKSPACE_URL}>
              Explore the platform
            </a>
          </p>
          <p className="hero-note" data-reveal style={step(3)}>
            No account needed. Your files stay in your browser.
          </p>
        </div>
        <figure className="sheet" data-reveal style={step(2)}>
          <figcaption>
            <span>Docket, March 2026</span>
            <span className="demo-tag">Demonstration data</span>
          </figcaption>
          <div className="sheet-body">
            <table>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Service</th>
                  <th scope="col" className="sheet-time">Time of day</th>
                  <th scope="col" className="num">Hours</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row, i) => (
                  <tr key={row.text} data-reveal style={step(4 + i)} className={row.flagged ? 'is-flagged' : undefined}>
                    <td>{row.date}</td>
                    <td>{row.text}</td>
                    <td className="sheet-time">{row.time || <span className="visually-hidden">Not recorded</span>}</td>
                    <td className="num">{row.hours}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="margin-note" data-reveal style={step(9)}>
              Which counsel, about what, and why 0.4 when LAO allows 0.1 for a letter?
            </p>
          </div>
        </figure>
      </div>
    </section>
  );
}
