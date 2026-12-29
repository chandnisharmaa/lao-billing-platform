import { useState } from 'react';
import type { ReviewItem } from '../../../analysis/analyse';
import { applySuggestion, decline, override, reopen } from '../../../analysis/decisions';
import { Field, Level, TextWithBlanks } from '../../../components/ui';
import { SourceLink } from '../../../components/Citation';
import type { LogEntry, WorkLog } from '../../../domain/types';
import type { RuleBook } from '../../../rules/rulebook';
import { href } from '../../router';

const STATE_TEXT = { open: '', declined: 'Suggestion rejected', overridden: 'Overridden', resolved: 'Resolved' };

/** What the entry would look like if the suggestion were accepted. */
function preview(entry: LogEntry | undefined, item: ReviewItem): string | null {
  const { edit } = item.finding.suggestion;
  if (!edit || !entry) return null;
  if (edit.type === 'append') return `${entry.current.description.trim().replace(/[.;,]$/, '')}${edit.text}`;
  if (edit.type === 'set') return `Hours: ${edit.value}`;
  return null;
}

const ACCEPT_LABEL = { append: 'Accept suggestion', set: 'Accept suggestion', exclude: 'Accept: leave it out', sort: 'Accept: sort by date' };

export function FlagCard({
  item,
  entry,
  log,
  book,
  change,
  onEdit,
  related,
  collapsed,
}: {
  item: ReviewItem;
  entry?: LogEntry | undefined;
  log: WorkLog;
  book: RuleBook;
  change: (log: WorkLog) => void;
  onEdit?: (() => void) | undefined;
  related: (id: string) => void;
  /** Shows only the heading until opened, for flags that apply to the whole log. */
  collapsed?: boolean;
}) {
  const { finding, state, decision } = item;
  const [overriding, setOverriding] = useState(false);
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const shown = preview(entry, item);
  const { edit } = finding.suggestion;
  const relatedEntries = finding.relatedEntryIds.map((id) => log.entries.find((e) => e.id === id)).filter((e) => e !== undefined);

  if (state !== 'open')
    return (
      <article className="flag flag-closed" aria-label={finding.issue}>
        <p>
          <span className="flag-done">{STATE_TEXT[state]}.</span> {finding.issue}
          {decision?.note && <span className="sub">Reason: {decision.note}</span>}
          {state === 'resolved' && decision?.kind === 'accepted' && <span className="sub">You accepted the suggestion.</span>}
        </p>
        {state !== 'resolved' && (
          <button type="button" className="btn-quiet" onClick={() => change(reopen(log, finding))}>
            Reopen
          </button>
        )}
      </article>
    );

  const body = (
    <>
      <dl>
        <dt>Why it could cause a billing problem</dt>
        <dd>{finding.why}</dd>
        {relatedEntries.length > 0 && (
          <>
            <dt>{relatedEntries.length === 1 ? 'Other entry' : 'Entries'}</dt>
            <dd className="related">
              {relatedEntries.slice(0, 12).map((e) => (
                <button key={e.id} type="button" className="btn-quiet" onClick={() => related(e.id)}>
                  Entry {e.position}
                </button>
              ))}
              {relatedEntries.length > 12 && <span>and {relatedEntries.length - 12} more</span>}
            </dd>
          </>
        )}
        <dt>Suggested improvement</dt>
        <dd>
          {finding.suggestion.text}
          {shown && (
            <p className="suggested">
              <TextWithBlanks text={shown} />
            </p>
          )}
        </dd>
        <dt>LAO reference</dt>
        <dd>
          {finding.ruleIds.length === 0 && 'None recorded.'}
          {finding.ruleIds.map((id) => {
            const rule = book.get(id);
            return rule ? (
              <p key={id} className="reference">
                <a href={href('rules', id)}>{rule.name}</a>
                <span className="sub">
                  <SourceLink rule={rule} />
                </span>
              </p>
            ) : null;
          })}
        </dd>
        <dt>Confidence</dt>
        <dd>
          <strong>{finding.confidence[0]!.toUpperCase() + finding.confidence.slice(1)}.</strong> {finding.confidenceReason}
        </dd>
      </dl>
      {overriding ? (
        <form
          className="override"
          onSubmit={(event) => {
            event.preventDefault();
            setTried(true);
            if (!reason.trim()) return;
            change(override(log, finding, reason));
          }}
        >
          <Field label="Why is this entry right as it stands?" hint="Kept in your review record. It is not added to the docket." error={tried && !reason.trim() ? 'Enter a short reason.' : null}>
            {(p) => <input {...p} type="text" autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          <div className="flag-actions">
            <button type="submit" className="btn btn-small btn-primary">
              Override flag
            </button>
            <button type="button" className="btn btn-small" onClick={() => setOverriding(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flag-actions">
          {edit && (
            <button type="button" className="btn btn-small btn-primary" onClick={() => change(applySuggestion(log, finding))}>
              {ACCEPT_LABEL[edit.type]}
            </button>
          )}
          {!edit && onEdit && (
            <button type="button" className="btn btn-small btn-primary" onClick={onEdit}>
              Edit entry
            </button>
          )}
          <button type="button" className="btn btn-small" onClick={() => change(decline(log, finding))}>
            Reject suggestion
          </button>
          <button type="button" className="btn btn-small" onClick={() => setOverriding(true)}>
            Override
          </button>
        </div>
      )}
    </>
  );

  if (collapsed)
    return (
      <details className={`flag flag-${finding.level}`}>
        <summary>
          <Level level={finding.level} /> <span className="summary-issue">{finding.issue}</span>
        </summary>
        {body}
      </details>
    );
  return (
    <article className={`flag flag-${finding.level}`} aria-label={finding.issue}>
      <header>
        <Level level={finding.level} />
        <h3>{finding.issue}</h3>
      </header>
      {body}
    </article>
  );
}
