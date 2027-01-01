import { useEffect, useMemo, useRef, useState } from 'react';
import type { Review, ReviewItem } from '../../../analysis/analyse';
import { isEdited, setSorted } from '../../../analysis/decisions';
import type { FindingLevel } from '../../../analysis/types';
import { LEVEL_LABEL, LevelShape, Notice, TextWithBlanks } from '../../../components/ui';
import { formatDate } from '../../../deadlines/dates';
import type { WorkLog } from '../../../domain/types';
import { useRuleBook } from '../../../rules/useRuleBook';
import { formatAmount, formatTime, plural } from '../../format';
import { EntryPanel } from './EntryPanel';
import { FlagCard } from './FlagCard';

type Filter = 'all' | 'open' | FindingLevel;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All entries' },
  { value: 'open', label: 'Open flags' },
  { value: 'conflict', label: 'Confirmed' },
  { value: 'concern', label: 'Potential' },
  { value: 'suggestion', label: 'Suggestions' },
];

const PAGE = 150;
const PHONE = '(max-width: 47rem)';

export function ReviewTab({ log, review, change }: { log: WorkLog; review: Review; change: (log: WorkLog) => void }) {
  const book = useRuleBook();
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);
  const panel = useRef<HTMLDivElement>(null);
  // On a phone the list and the entry take turns on the screen. Wider screens show both.
  const [reading, setReading] = useState(false);

  const { byEntry, whole } = useMemo(() => {
    const map = new Map<string, ReviewItem[]>();
    const general: ReviewItem[] = [];
    for (const item of review.items) {
      if (!item.finding.entryId) general.push(item);
      else map.set(item.finding.entryId, [...(map.get(item.finding.entryId) ?? []), item]);
    }
    return { byEntry: map, whole: general };
  }, [review]);

  const openOn = (id: string) => (byEntry.get(id) ?? []).filter((i) => i.state === 'open');
  const flagged = log.entries.filter((e) => openOn(e.id).length > 0);
  const [selected, setSelected] = useState<string | null>(() => flagged[0]?.id ?? log.entries[0]?.id ?? null);
  const entry = log.entries.find((e) => e.id === selected);

  const visible = log.entries.filter((e) => {
    if (filter === 'all') return true;
    const open = openOn(e.id);
    return filter === 'open' ? open.length > 0 : open.some((i) => i.finding.level === filter);
  });

  const select = (id: string, reveal = true) => {
    setSelected(id);
    setReading(true);
    if (!reveal || !window.matchMedia('(max-width: 74rem)').matches) return;
    requestAnimationFrame(() => {
      panel.current?.scrollIntoView({ block: 'start' });
      if (window.matchMedia(PHONE).matches) panel.current?.querySelector('h2')?.focus({ preventScroll: true });
    });
  };
  const backToList = () => {
    setReading(false);
    requestAnimationFrame(() => {
      const row = document.getElementById(`row-${selected}`);
      row?.scrollIntoView({ block: 'center' });
      row?.querySelector('button')?.focus({ preventScroll: true });
    });
  };
  // Moving between flags should bring the row into view in the table as well.
  useEffect(() => {
    if (window.matchMedia('(max-width: 74rem)').matches) return;
    document.getElementById(`row-${selected}`)?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const position = entry ? log.entries.indexOf(entry) : -1;
  const next = flagged.find((e) => log.entries.indexOf(e) > position)?.id ?? null;
  const previous = [...flagged].reverse().find((e) => log.entries.indexOf(e) < position)?.id ?? null;
  const count = (f: Filter) => (f === 'all' ? log.entries.length : f === 'open' ? review.open.total : review.open[f]);

  return (
    <div className={reading ? 'review-tab is-reading' : 'review-tab'}>
      {whole.length > 0 && (
        <section className="block whole-log" aria-labelledby="whole-heading">
          <h2 id="whole-heading">About the whole log</h2>
          <div className="whole-flags">
            {whole.map((item) => (
              <FlagCard key={item.finding.key} item={item} log={log} book={book} change={change} related={(id) => select(id)} collapsed />
            ))}
          </div>
        </section>
      )}

      <fieldset className="filters">
        <legend className="visually-hidden">Show</legend>
        {FILTERS.map((f) => (
          <label key={f.value} className={filter === f.value ? 'is-on' : undefined}>
            <input
              type="radio"
              name="filter"
              className="visually-hidden"
              checked={filter === f.value}
              onChange={() => {
                setFilter(f.value);
                setLimit(PAGE);
              }}
            />
            {f.value !== 'all' && f.value !== 'open' && (
              <span className={`level-${f.value}`}>
                <LevelShape level={f.value} />
              </span>
            )}
            {f.label} <span className="count">{count(f.value)}</span>
          </label>
        ))}
        {log.sortByDate && (
          <span className="sorted-note">
            Exports in date order.{' '}
            <button type="button" className="btn-quiet" onClick={() => change(setSorted(log, false))}>
              Use the original order
            </button>
          </span>
        )}
      </fieldset>

      <div className="review-split">
        <div className="table-wrap review-table" tabIndex={0} role="region" aria-label="Entries">
          {/* The phone layout turns rows into grids, so the table roles are stated outright. */}
          <table className="data entries" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">No.</th>
                <th role="columnheader" scope="col">Date</th>
                <th role="columnheader" scope="col">Description</th>
                <th role="columnheader" scope="col" className="num">Hours</th>
                <th role="columnheader" scope="col">Flags</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {visible.slice(0, limit).map((e) => {
                const open = openOn(e.id);
                const closed = (byEntry.get(e.id)?.length ?? 0) - open.length;
                const c = e.current;
                const times = [formatTime(c.start), formatTime(c.end)].filter(Boolean).join(' – ');
                return (
                  <tr
                    role="row"
                    key={e.id}
                    id={`row-${e.id}`}
                    className={[e.id === selected ? 'is-selected' : '', e.excluded ? 'is-excluded' : ''].filter(Boolean).join(' ') || undefined}
                    onClick={() => select(e.id)}
                  >
                    <td role="cell">
                      <button type="button" className="row-button" aria-pressed={e.id === selected} aria-label={`Open entry ${e.position}`}>
                        {e.position}
                      </button>
                    </td>
                    <td role="cell" className="when">
                      {c.date ? formatDate(c.date, 'short') : <span className="missing">{c.dateText || 'Missing'}</span>}
                      {(c.timekeeper || times) && <span className="sub">{[c.timekeeper, times].filter(Boolean).join(', ')}</span>}
                    </td>
                    <td role="cell" className="what">
                      {c.description ? <TextWithBlanks text={c.description} /> : <span className="missing">Missing</span>}
                      {(isEdited(e) || e.excluded || e.note) && (
                        <span className="sub">{[e.excluded ? 'Left out' : isEdited(e) ? 'Edited' : '', e.note ? 'Has a note' : ''].filter(Boolean).join('. ')}</span>
                      )}
                    </td>
                    <td role="cell" className="num">{c.kind === 'disbursement' ? formatAmount(c.amount) : (c.hours === null ? <span className="missing">{c.hoursText || 'Missing'}</span> : Math.round(c.hours * 100) / 100)}</td>
                    <td role="cell" className="row-flags">
                      {open.map((i) => (
                        <span key={i.finding.key} className={`level level-${i.finding.level}`}>
                          <LevelShape level={i.finding.level} />
                          <span>
                            {i.finding.issue}
                            <span className="visually-hidden"> ({LEVEL_LABEL[i.finding.level]})</span>
                          </span>
                        </span>
                      ))}
                      {open.length === 0 && closed > 0 && <span className="muted">{plural(closed, 'flag')} closed</span>}
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr role="row">
                  <td role="cell" colSpan={5} className="muted">
                    Nothing left under this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {visible.length > limit && (
            <p className="more">
              <button type="button" className="btn btn-small" onClick={() => setLimit(limit + PAGE)}>
                Show {Math.min(PAGE, visible.length - limit)} more of {visible.length}
              </button>
            </p>
          )}
        </div>
        <div ref={panel} className="panel-slot">
          <button type="button" className="btn-quiet to-list" onClick={backToList}>
            ← All entries
          </button>
          {entry ? (
            <EntryPanel key={entry.id} log={log} entry={entry} items={byEntry.get(entry.id) ?? []} book={book} change={change} select={select} previous={previous} next={next} />
          ) : (
            <Notice>Select an entry to see it here.</Notice>
          )}
        </div>
      </div>
    </div>
  );
}
