import { useState } from 'react';
import { Notice } from '../../../components/ui';
import { daysBetween, describeDistance, formatDate, today } from '../../../deadlines/dates';
import { compareOfficial, toDeadline } from '../../../deadlines/official';
import type { CaseRecord } from '../../../domain/types';
import { newId, store } from '../../../persistence/store';
import { useAppState } from '../../../persistence/useStore';
import { useRuleBook } from '../../../rules/useRuleBook';
import { plural } from '../../format';
import { href } from '../../router';

/** What this certificate's own dates produce, beside what is already tracked for it. */
export function OfficialPanel({ record }: { record: CaseRecord }) {
  const { deadlines, settings } = useAppState();
  const book = useRuleBook();
  const now = today();
  const rows = compareOfficial(record, deadlines, book);
  const unsaved = rows.filter((r) => !r.saved);
  const moved = rows.filter((r) => r.moved);
  // Past dates may already have been dealt with, so they are offered but not ticked.
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const isPicked = (kind: string, date: string) => picked[kind] ?? date >= now;
  const chosen = unsaved.filter((r) => isPicked(r.official.kind, r.official.date));

  if (!record.issueDate)
    return (
      <Notice title="No certificate issue date">
        LAO deadlines run from the date a certificate was issued. <a href={href('cases', record.id, { edit: '1' })}>Add it to {record.reference}</a> to
        calculate them.
      </Notice>
    );

  return (
    <div className="official">
      {moved.length > 0 && (
        <Notice tone="caution" title="The certificate dates have changed">
          <p>
            {plural(moved.length, 'saved deadline')} no longer {moved.length === 1 ? 'matches' : 'match'} them.{' '}
            <button
              type="button"
              className="btn-quiet"
              onClick={() => {
                void store.putMany({ deadlines: moved.map((m) => ({ ...m.saved!, date: m.official.date, basis: m.official.basis })) });
                store.record(`Deadlines recalculated for ${record.reference}`, href('deadlines'), record.isDemo);
              }}
            >
              Move {moved.length === 1 ? 'it' : 'them'} to the new {moved.length === 1 ? 'date' : 'dates'}
            </button>
          </p>
        </Notice>
      )}
      {unsaved.length === 0 ? (
        <p className="muted">Every deadline these dates produce is already being tracked.</p>
      ) : (
        <>
          <p className="fieldset-hint">
            Worked out from this certificate alone. LAO prints billing deadlines on the cover page, so check each date against it and confirm it once saved.
          </p>
          <ul className="official-list">
            {unsaved.map(({ official: o }) => (
              <li key={o.kind}>
                <label className="check">
                  <input type="checkbox" checked={isPicked(o.kind, o.date)} onChange={(e) => setPicked({ ...picked, [o.kind]: e.target.checked })} />
                  <span>
                    <strong>{formatDate(o.date)}</strong>, {o.title.toLowerCase()}
                    {o.date < now && <span className="past"> ({describeDistance(daysBetween(now, o.date)).replace('overdue', 'ago')})</span>}
                    <span className="sub">{o.basis}</span>
                  </span>
                </label>
                <a href={href('rules', o.ruleId)}>
                  See the rule<span className="visually-hidden"> for {o.title}</span>
                </a>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn"
            disabled={!chosen.length}
            onClick={() => {
              void store.putMany({ deadlines: chosen.map((r) => toDeadline(r.official, newId(), record, settings.defaultReminderDays)) });
              store.record(`${plural(chosen.length, 'deadline')} added for ${record.reference}`, href('deadlines'), record.isDemo);
              setPicked({});
            }}
          >
            Track {chosen.length ? plural(chosen.length, 'deadline') : 'deadlines'}
          </button>
        </>
      )}
    </div>
  );
}
