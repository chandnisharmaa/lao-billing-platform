import { useId, useRef, useState } from 'react';
import { ExternalLink, Level, LevelShape, TextWithBlanks } from '../../components/ui';
import { previewLog } from '../../demo/preview';

export function ReviewSection() {
  const [selected, setSelected] = useState(0);
  const panelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const { flag } = previewLog[selected]!;
  const choose = (i: number) => {
    setSelected(i);
    // On a phone the explanation is below the list, so bring it into view.
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'nearest' }));
  };
  return (
    <section className="review" id="review">
      <div className="wrap">
        <div className="review-head">
          <h2 data-reveal>Tenths shows you what to fix</h2>
          <p>Upload your log as a PDF, Word, Excel or CSV file. Tenths checks every line against LAO’s rules. You decide what changes.</p>
        </div>

        <figure className="preview" data-reveal>
          <ol className="preview-list">
            {previewLog.map((entry, i) => (
              <li key={entry.id}>
                <button type="button" aria-pressed={i === selected} aria-controls={panelId} onClick={() => choose(i)}>
                  <span className="preview-text">{entry.description}</span>
                  <span className="preview-hours">{entry.hours}</span>
                  <span className={`preview-flag level-${entry.flag.level}`}>
                    <LevelShape level={entry.flag.level} />
                    {entry.flag.short}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div ref={panel} className="preview-note" id={panelId} aria-live="polite">
            <Level level={flag.level} />
            <p>{flag.why}</p>
            <h3>What to do</h3>
            <p>
              <TextWithBlanks text={flag.suggestion} />
            </p>
            <p className="preview-source">
              <ExternalLink href={flag.href}>{flag.reference}</ExternalLink>
            </p>
          </div>
          <figcaption className="quiet">Made-up example. Pick an entry to see what Tenths says.</figcaption>
        </figure>
      </div>
    </section>
  );
}
