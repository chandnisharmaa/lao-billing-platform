import { useId, useRef, useState } from 'react';
import { ExternalLink, Level, LevelShape, TextWithBlanks } from '../../components/ui';
import { formatDate } from '../../deadlines/dates';
import { previewLog } from '../../demo/preview';
import { inMinutes } from '../../rules/rates';

const CONFIDENCE = { high: 'High', medium: 'Medium', low: 'Low' };

export function ReviewSection() {
  const [selected, setSelected] = useState(1);
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const row = previewLog[selected]!;
  const flag = row.flag;
  const choose = (i: number) => {
    setSelected(i);
    // On a phone the explanation is below the list, so bring it into view.
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'nearest' }));
  };
  return (
    <section className="review" id="review">
      <div className="wrap">
        <div className="review-head">
          <h2 data-reveal>Owed goes through your log line by line</h2>
          <p>
            Upload the log you already have: PDF, Word, Excel or CSV. Owed compares every entry with the rules LAO publishes and
            tells you what it found. You can use the suggestion, write your own, or say the entry is fine. Your original file
            doesn’t change.
          </p>
        </div>

        <figure className="preview" data-reveal>
          <figcaption>
            <span>Pick a flagged entry to see what Owed says about it.</span>
            <span className="demo-tag">Made-up example</span>
          </figcaption>
          <div className="preview-body">
            <ol className="preview-list">
              {previewLog.map((entry, i) => {
                const line = (
                  <>
                    <span className="preview-meta">
                      {formatDate(entry.date, 'short')}
                      <span>
                        {entry.hours} hours ({inMinutes(Number(entry.hours))})
                      </span>
                    </span>
                    <span className="preview-text">{entry.description}</span>
                    {entry.flag ? (
                      <span className={`preview-flag level-${entry.flag.level}`}>
                        <LevelShape level={entry.flag.level} />
                        {entry.flag.short}
                      </span>
                    ) : (
                      <span className="preview-flag preview-clear">Nothing to fix</span>
                    )}
                  </>
                );
                return (
                  <li key={entry.id}>
                    {entry.flag ? (
                      <button type="button" aria-pressed={i === selected} aria-controls={panelId} onClick={() => choose(i)}>
                        {line}
                      </button>
                    ) : (
                      <div>{line}</div>
                    )}
                  </li>
                );
              })}
            </ol>
            <div ref={panel} className="preview-note" id={panelId} aria-live="polite">
              {flag && (
                <>
                  <Level level={flag.level} />
                  <p className="preview-entry">
                    {row.description}, {row.hours}
                  </p>
                  <dl>
                    <dt>Why it could be a problem</dt>
                    <dd>{flag.why}</dd>
                    <dt>What to do</dt>
                    <dd>
                      <TextWithBlanks text={flag.suggestion} />
                    </dd>
                    <dt>Where LAO says so</dt>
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

        <dl className="levels">
          <div>
            <dt>
              <Level level="conflict" />
            </dt>
            <dd>The entry breaks an LAO rule that we’ve checked and linked to.</dd>
          </div>
          <div>
            <dt>
              <Level level="concern" />
            </dt>
            <dd>It might break a rule. Owed can’t tell from the log alone, so it tells you what to check.</dd>
          </div>
          <div>
            <dt>
              <Level level="suggestion" />
            </dt>
            <dd>It doesn’t break a rule. A few more words would make it easier to follow.</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
