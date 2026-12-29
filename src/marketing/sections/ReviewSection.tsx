import { useId, useState } from 'react';
import { ExternalLink, Level, LevelShape, TextWithBlanks } from '../../components/ui';
import { previewLog } from '../../demo/preview';
import { step } from '../useReveal';

const CONFIDENCE = { high: 'High', medium: 'Medium', low: 'Low' };

export function ReviewSection() {
  const [selected, setSelected] = useState(1);
  const panelId = useId();
  const row = previewLog[selected]!;
  const flag = row.flag;
  return (
    <section className="review" id="review">
      <div className="wrap">
        <div className="review-head">
          <h2 data-reveal>Read your log the way a reviewer will.</h2>
          <p data-reveal style={step(1)}>
            Upload a PDF, Word, CSV or Excel log. Every entry is laid out in one table and checked against the rules LAO
            publishes. You see what is wrong, why it matters, and where LAO says so. Then you decide.
          </p>
        </div>

        <figure className="preview" data-reveal style={step(2)}>
          <figcaption>
            <span>
              <strong>Reviewing a work log.</strong> Select a flagged entry to read the note.
            </span>
            <span className="demo-tag">Demonstration data</span>
          </figcaption>
          <div className="preview-body">
            <div className="preview-table">
              <table>
                <caption className="visually-hidden">Demonstration work log with flagged entries</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Description</th>
                    <th scope="col" className="num">Hours</th>
                    <th scope="col">Flag</th>
                  </tr>
                </thead>
                <tbody>
                  {previewLog.map((entry, i) => (
                    <tr key={entry.id} data-reveal style={step(3 + i)} className={i === selected ? 'is-selected' : undefined}>
                      <td>{entry.date}</td>
                      <td>{entry.description}</td>
                      <td className="num">{entry.hours}</td>
                      <td>
                        {entry.flag ? (
                          <button
                            type="button"
                            className={`preview-flag level-${entry.flag.level}`}
                            aria-pressed={i === selected}
                            aria-controls={panelId}
                            onClick={() => setSelected(i)}
                          >
                            <LevelShape level={entry.flag.level} />
                            {entry.flag.short}
                          </button>
                        ) : (
                          <span className="preview-clear">No flag</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="preview-note" id={panelId} aria-live="polite" data-reveal style={step(6)}>
              {flag && (
                <>
                  <Level level={flag.level} />
                  <dl>
                    <dt>Original entry</dt>
                    <dd className="quoted">
                      {row.description}, {row.hours}
                    </dd>
                    <dt>Why it could be a problem</dt>
                    <dd>{flag.why}</dd>
                    <dt>Suggested improvement</dt>
                    <dd>
                      <TextWithBlanks text={flag.suggestion} />
                    </dd>
                    <dt>LAO reference</dt>
                    <dd>
                      <ExternalLink href={flag.href}>{flag.reference}</ExternalLink>
                    </dd>
                    <dt>Confidence</dt>
                    <dd>{CONFIDENCE[flag.confidence]}</dd>
                  </dl>
                </>
              )}
            </div>
          </div>
        </figure>

        <div className="levels">
          <p className="levels-intro" data-reveal>
            Three kinds of flag, kept apart, because “this breaks a rule” and “this could be clearer” are different
            conversations.
          </p>
          <dl>
            <div data-reveal style={step(1)}>
              <dt>
                <Level level="conflict" />
              </dt>
              <dd>The entry as written conflicts with a verified LAO rule, such as a two-hour service with no start time.</dd>
            </div>
            <div data-reveal style={step(2)}>
              <dt>
                <Level level="concern" />
              </dt>
              <dd>It may conflict, but the answer depends on something the log doesn’t show. Nothing is called non-billable on a hunch.</dd>
            </div>
            <div data-reveal style={step(3)}>
              <dt>
                <Level level="suggestion" />
              </dt>
              <dd>No rule is at stake. More detail would make the time easier to understand.</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
