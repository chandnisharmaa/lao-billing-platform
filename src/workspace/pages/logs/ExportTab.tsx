import type { Review } from '../../../analysis/analyse';
import { completeReview, reopenReview } from '../../../analysis/decisions';
import { useDraft } from '../../../components/inputs';
import { Field, Notice } from '../../../components/ui';
import { formatDateTime } from '../../../deadlines/dates';
import type { WorkLog } from '../../../domain/types';
import { baseName, download } from '../../../exports/download';
import { docketCsv, docketDocx, docketXlsx, reviewRecordDocx, summarize } from '../../../exports/logExport';
import { store } from '../../../persistence/store';
import { useAppState } from '../../../persistence/useStore';
import { useRuleBook } from '../../../rules/useRuleBook';
import { formatAmount, plural } from '../../format';
import { href } from '../../router';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function ExportTab({ log, review, change }: { log: WorkLog; review: Review; change: (log: WorkLog) => void }) {
  const { cases } = useAppState();
  const book = useRuleBook();
  const summary = summarize(log);
  const name = baseName(log.name);
  const note = useDraft(log.note, (value) => change({ ...log, note: value }));
  const caseRecord = cases.find((c) => c.id === log.caseId);

  const save = (kind: 'docx' | 'xlsx' | 'csv' | 'record') => {
    if (kind === 'docx') download(docketDocx(log), `${name} reviewed.docx`, DOCX);
    if (kind === 'xlsx') download(docketXlsx(log), `${name} reviewed.xlsx`, XLSX);
    if (kind === 'csv') download(docketCsv(log), `${name} reviewed.csv`, 'text/csv;charset=utf-8');
    if (kind === 'record') download(reviewRecordDocx(log, review, book, caseRecord?.reference ?? null), `${name} review record.docx`, DOCX);
    store.record(`${kind === 'record' ? 'Review record' : 'Reviewed log'} exported for “${log.name}”`, href('logs', log.id, { view: 'export' }), log.isDemo);
  };

  const { conflict, concern, suggestion, total } = review.open;
  return (
    <div className="export">
      {summary.blanks > 0 && (
        <Notice tone="error" title={`${plural(summary.blanks, 'blank')} still to fill in`}>
          Accepted wording has blanks marked “fill in.” They will appear in the exported docket. Complete them before you use it.
        </Notice>
      )}
      {total > 0 && summary.blanks === 0 && (
        <Notice tone="caution" title={`${plural(total, 'flag')} still open`}>
          {plural(conflict, 'confirmed conflict')}, {plural(concern, 'potential concern')} and {plural(suggestion, 'suggestion')}. You can export now and come back to them.
        </Notice>
      )}
      <section className="block">
        <h2>Reviewed docket</h2>
        <p className="fieldset-hint">
          {plural(summary.entries.length, 'entry', 'entries')}, {summary.hours} hours
          {summary.amount ? `, ${formatAmount(summary.amount)} in disbursements` : ''}
          {summary.leftOut ? `, ${plural(summary.leftOut, 'entry', 'entries')} left out` : ''}. Flags, decisions and notes are not included. {log.isDemo && 'This is demonstration data.'}
        </p>
        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={() => save('docx')}>
            Word document
          </button>
          <button type="button" className="btn" onClick={() => save('xlsx')}>
            Excel workbook
          </button>
          <button type="button" className="btn" onClick={() => save('csv')}>
            CSV file
          </button>
        </div>
      </section>
      <section className="block">
        <h2>Review record</h2>
        <p className="fieldset-hint">Every flag, decision, reason, note and change, for your own file. Not meant for LAO.</p>
        <Field label="Note on the whole log">{(p) => <textarea {...p} {...note} rows={3} />}</Field>
        <div className="form-actions">
          <button type="button" className="btn" onClick={() => save('record')}>
            Export review record
          </button>
        </div>
      </section>
      <section className="block">
        <h2>Finish</h2>
        {log.status === 'reviewed' ? (
          <p>
            Marked complete {log.reviewedAt && formatDateTime(log.reviewedAt)}.{' '}
            <button type="button" className="btn-quiet" onClick={() => change(reopenReview(log))}>
              Reopen the review
            </button>
          </p>
        ) : (
          <>
            <p className="fieldset-hint">
              Marking a log complete takes it off your waiting list. It does not mean LAO will accept or pay the account.
            </p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                change(completeReview(log, total));
                store.record(`Review of “${log.name}” marked complete`, href('logs', log.id), log.isDemo);
              }}
            >
              Mark review complete
            </button>
          </>
        )}
      </section>
    </div>
  );
}
