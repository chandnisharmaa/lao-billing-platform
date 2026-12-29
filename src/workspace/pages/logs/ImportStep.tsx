import { useMemo, useState } from 'react';
import { Field, Notice } from '../../../components/ui';
import { NumberInput } from '../../../components/inputs';
import { formatDate } from '../../../deadlines/dates';
import { defaultOptions, planTables, readDocument, usable, type ReadingOptions, type TablePlan } from '../../../documents/entries';
import { ROLE_LABEL, type ColumnRole } from '../../../documents/headers';
import { createWorkLog } from '../../../documents/importLog';
import { baseName } from '../../../exports/download';
import { newId, store } from '../../../persistence/store';
import { useAppState } from '../../../persistence/useStore';
import { formatAmount, formatBytes, formatTime, plural } from '../../format';
import { PageHeader } from '../../PageHeader';
import { go, href } from '../../router';
import type { LoadedFile } from '../LogsPage';

const KIND_LABEL = { pdf: 'PDF', docx: 'Word document', csv: 'CSV or text', xlsx: 'Excel workbook' };

/** The lawyer checks what was read before it becomes a log. Nothing is saved until then. */
export function ImportStep({ file, caseId, onCancel }: { file: LoadedFile; caseId: string | null; onCancel: () => void }) {
  const { cases, settings } = useAppState();
  const [plans, setPlans] = useState<TablePlan[]>(() => planTables(file.doc));
  const [options, setOptions] = useState<ReadingOptions>(() => defaultOptions(file.doc, plans));
  const [name, setName] = useState(baseName(file.name));
  const [linkedCase, setLinkedCase] = useState(caseId ?? '');
  const reading = useMemo(() => readDocument(file.doc, plans, options), [file.doc, plans, options]);
  const set = (patch: Partial<ReadingOptions>) => setOptions((o) => ({ ...o, ...patch }));

  const setRole = (planIndex: number, column: number, role: ColumnRole) =>
    setPlans((current) =>
      current.map((plan, i) => {
        if (i !== planIndex) return plan;
        // Each meaning belongs to one column, so choosing it here releases it elsewhere.
        const roles = plan.roles.map((r, c) => (c === column ? role : r === role && role !== 'ignore' ? 'ignore' : r));
        return { ...plan, roles, include: usable(roles) };
      }),
    );

  const save = () => {
    const id = newId();
    const { log, stored } = createWorkLog(file.doc, reading, {
      id,
      name,
      file: { name: file.name, type: file.type, bytes: file.bytes },
      sha256: file.sha256,
      caseId: linkedCase || null,
      keepOriginal: settings.keepOriginalFiles,
    });
    void store.putMany({ logs: [log] }, stored ? [stored] : []);
    store.record(`Log “${log.name}” uploaded with ${plural(log.entries.length, 'entry', 'entries')}`, href('logs', id));
    go(href('logs', id));
  };

  const questions = reading.ambiguousDates > 0 || reading.missingYears > 0 || reading.blankDates > 0;
  const tables = plans.filter((p) => p.grid.rows.length > 0);

  return (
    <>
      <PageHeader
        title="Check what was read"
        back={{ href: href('logs'), label: 'Review Work Log' }}
        intro={
          <>
            {file.name}, {KIND_LABEL[file.doc.kind]}, {formatBytes(file.bytes.length)}
            {file.doc.pageCount ? `, ${plural(file.doc.pageCount, 'page')}` : ''}. Compare the table below with your
            document before saving.
          </>
        }
      />
      {file.doc.warnings.map((warning) => (
        <Notice key={warning} tone="caution">
          {warning}
        </Notice>
      ))}

      {questions && (
        <section className="block questions">
          <h2>Settle these first</h2>
          <div className="field-grid">
            {reading.ambiguousDates > 0 && (
              <Field
                label="How are dates like 03/04/2026 written?"
                hint={`${plural(reading.ambiguousDates, 'date')} could be read either way.`}
              >
                {(p) => (
                  <select {...p} value={options.dateOrder} onChange={(e) => set({ dateOrder: e.target.value as ReadingOptions['dateOrder'] })}>
                    <option value="month-first">Month first (March 4)</option>
                    <option value="day-first">Day first (April 3)</option>
                  </select>
                )}
              </Field>
            )}
            {reading.missingYears > 0 && (
              <Field label="Year for dates written without one" hint={`${plural(reading.missingYears, 'date')} gave no year.`}>
                {(p) => <NumberInput {...p} value={options.year} onChange={(v) => set({ year: v && v >= 2000 && v <= 2100 ? v : null })} />}
              </Field>
            )}
          </div>
          {reading.blankDates > 0 && (
            <label className="check">
              <input type="checkbox" checked={options.repeatDates} onChange={(e) => set({ repeatDates: e.target.checked })} />
              <span>
                {plural(reading.blankDates, 'row')} left the date blank. Use the date from the row above.
                <span className="sub">Leave this off if a blank means the date is missing. Those entries will be flagged.</span>
              </span>
            </label>
          )}
        </section>
      )}

      {tables.length > 0 && (
        <section className="block">
          <h2>Columns</h2>
          {tables.map((plan) => {
            const index = plans.indexOf(plan);
            const body = plan.grid.rows.slice(plan.headerRow === null ? 0 : plan.headerRow + 1);
            const header = plan.headerRow === null ? null : plan.grid.rows[plan.headerRow]!.cells;
            return (
              <fieldset key={index} className="columns">
                {tables.length > 1 && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={plan.include}
                      onChange={(e) => setPlans((all) => all.map((p, i) => (i === index ? { ...p, include: e.target.checked } : p)))}
                    />
                    Read “{plan.grid.label}” ({plural(body.length, 'row')})
                  </label>
                )}
                {(plan.include || tables.length === 1) && (
                  <div className="column-list">
                    {plan.roles.map((role, c) => {
                      const sample = body.map((r) => r.cells[c]).find(Boolean);
                      const label = header?.[c] || `Column ${c + 1}`;
                      if (!sample && !header?.[c]) return null;
                      return (
                        <Field key={c} label={label} hint={sample ? `Example: ${sample.slice(0, 48)}${sample.length > 48 ? '…' : ''}` : 'Empty'}>
                          {(p) => (
                            <select {...p} value={role} onChange={(e) => setRole(index, c, e.target.value as ColumnRole)}>
                              {Object.entries(ROLE_LABEL).map(([value, text]) => (
                                <option key={value} value={value}>
                                  {text}
                                </option>
                              ))}
                            </select>
                          )}
                        </Field>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            );
          })}
          {!plans.some((p) => p.include) && (
            <Notice tone="caution" title="No table looks like a log">
              Choose which column holds the description, and which holds the date or hours.
            </Notice>
          )}
        </section>
      )}

      {(reading.setAside.length > 0 || options.keepRows.length > 0) && (
        <section className="block">
          <h2>Set aside ({reading.setAside.length})</h2>
          {options.keepRows.length > 0 && (
            <p className="fieldset-hint">
              {plural(options.keepRows.length, 'line')} moved into the entries.{' '}
              <button type="button" className="btn-quiet" onClick={() => set({ keepRows: [] })}>
                Put back
              </button>
            </p>
          )}
          <p className="fieldset-hint">These lines did not look like entries. Tick any that are.</p>
          <ul className="set-aside">
            {reading.setAside.slice(0, 100).map((row) => (
              <li key={row.key}>
                <label className="check">
                  <input type="checkbox" checked={false} onChange={() => set({ keepRows: [...options.keepRows, row.key] })} />
                  <span>
                    {row.text}
                    <span className="sub">
                      {row.page ? `Page ${row.page}. ` : `Row ${row.row}. `}
                      {row.reason}.
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="block">
        <h2>{plural(reading.entries.length, 'entry', 'entries')}</h2>
        {reading.assumedAfternoon > 0 && (
          <p className="fieldset-hint">
            {plural(reading.assumedAfternoon, 'entry gives', 'entries give')} a time with no a.m. or p.m. Times from 1:00 to 6:59 were read as the
            afternoon.
          </p>
        )}
        {reading.entries.length === 0 ? (
          <Notice tone="caution" title="No entries were found">
            Check the columns above, or export the log in a table format such as CSV or Excel.
          </Notice>
        ) : (
          <div className="table-wrap table-tall" tabIndex={0} role="region" aria-label="Entries read from the file">
            <table className="data">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Who</th>
                  <th scope="col">Start</th>
                  <th scope="col">End</th>
                  <th scope="col" className="num">Hours</th>
                  <th scope="col">Description</th>
                </tr>
              </thead>
              <tbody>
                {reading.entries.slice(0, 500).map((e, i) => (
                  <tr key={i}>
                    <td className="nowrap">
                      {e.fields.date ? formatDate(e.fields.date, 'short') : <span className="missing">{e.fields.dateText || 'Missing'}</span>}
                    </td>
                    <td className="nowrap">{e.fields.timekeeper}</td>
                    <td className="nowrap">{formatTime(e.fields.start)}</td>
                    <td className="nowrap">{formatTime(e.fields.end)}</td>
                    <td className="num">
                      {e.fields.kind === 'disbursement' ? formatAmount(e.fields.amount) : (e.fields.hours ?? <span className="missing">{e.fields.hoursText || 'Missing'}</span>)}
                    </td>
                    <td>{e.fields.description || <span className="missing">Missing</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {reading.entries.length > 500 && <p className="muted">Showing the first 500. All {reading.entries.length} will be saved.</p>}
      </section>

      <section className="block form">
        <h2>Save the log</h2>
        <div className="field-grid">
          <Field label="Log name">{(p) => <input {...p} type="text" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Case" hint="A linked case lets the review check certificate dates and hours.">
            {(p) => (
              <select {...p} value={linkedCase} onChange={(e) => setLinkedCase(e.target.value)}>
                <option value="">Not linked</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.reference}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-primary" disabled={reading.entries.length === 0} onClick={save}>
            Save and review
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </section>
    </>
  );
}
