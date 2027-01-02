import { useState } from 'react';
import { findBlanks, hasBlanks } from '../../../analysis/blanks';
import { ConfirmButton, EmptyState, Field, Notice, TextWithBlanks } from '../../../components/ui';
import { formatDateTime } from '../../../deadlines/dates';
import type { DraftSection, HoursRequest } from '../../../domain/types';
import { download } from '../../../exports/download';
import { requestDocx, requestText } from '../../../exports/requestExport';
import { store } from '../../../persistence/store';
import { approvalBlockers, approve, canExport, editSection, generateDraft, isOutdated, markReviewed, removeSection, resetSection } from '../../../requests/requests';
import { plural } from '../../format';
import { href } from '../../router';

type Change = (request: HoursRequest) => void;

export function DraftTab({ request, change }: { request: HoursRequest; change: Change }) {
  if (!request.sections.length)
    return (
      <EmptyState title="No draft yet">
        <p>Tenths builds the draft from your answers. You can write it now and fill in the blanks later.</p>
        <p>
          <button type="button" className="btn btn-primary" onClick={() => change(generateDraft(request))}>
            Write the draft
          </button>{' '}
          <a className="btn" href={href('requests', request.id)}>
            Go to the details
          </a>
        </p>
      </EmptyState>
    );
  const kept = request.sections.filter((s) => s.edited).length;
  return (
    <div className="draft-layout">
      <div>
        {isOutdated(request) && (
          <Notice tone="caution" title="Your answers have changed since this draft was written">
            <p>
              {kept > 0 && `${plural(kept, 'section')} you rewrote will be kept as ${kept === 1 ? 'it is' : 'they are'}. `}
              <button type="button" className="btn-quiet" onClick={() => change(generateDraft(request))}>
                Update the draft
              </button>
            </p>
          </Notice>
        )}
        <article className="draft" aria-label="Draft request">
          {!canExport(request) && <p className="print-only">Draft for review. Not approved, and not for submission.</p>}
          <h2>Request for additional hours</h2>
          {request.sections.map((section) => (
            <Section key={section.id} section={section} request={request} change={change} />
          ))}
        </article>
      </div>
      <Approval request={request} change={change} />
    </div>
  );
}

function Section({ section, request, change }: { section: DraftSection; request: HoursRequest; change: Change }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(section.body);
  const blanks = findBlanks(section.body).length;
  return (
    <section className={section.reviewed ? 'draft-section is-reviewed' : 'draft-section'} aria-labelledby={`s-${section.id}`}>
      <h3 id={`s-${section.id}`}>{section.heading}</h3>
      {editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            change(editSection(request, section.id, text.trim()));
            setEditing(false);
          }}
        >
          <Field label={`Text of “${section.heading}”`} hint="Replace each “[fill in: …]” with what happened, or delete it if it doesn’t apply.">
            {(p) => <textarea {...p} autoFocus rows={Math.min(18, 4 + Math.ceil(text.length / 75) + text.split('\n').length)} value={text} onChange={(e) => setText(e.target.value)} />}
          </Field>
          <div className="flag-actions">
            <button type="submit" className="btn btn-small btn-primary">
              Save section
            </button>
            <button type="button" className="btn btn-small" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="draft-text">
            {section.body.split(/\n{2,}/).map((part, i) => (
              <p key={i}>
                <TextWithBlanks text={part} />
              </p>
            ))}
          </div>
          <div className="draft-tools">
            <label className="check">
              <input type="checkbox" checked={section.reviewed} disabled={hasBlanks(section.body)} onChange={(e) => change(markReviewed(request, section.id, e.target.checked))} />
              <span>
                I have read this section and it is accurate
                {blanks > 0 && <span className="sub">Complete {plural(blanks, 'blank')} first</span>}
              </span>
            </label>
            <span className="draft-links">
              <button
                type="button"
                className="btn-quiet"
                onClick={() => {
                  setText(section.body);
                  setEditing(true);
                }}
              >
                Edit<span className="visually-hidden"> {section.heading}</span>
              </button>
              {section.edited && (
                <button type="button" className="btn-quiet" onClick={() => change(resetSection(request, section.id))}>
                  Rebuild from answers
                </button>
              )}
              <ConfirmButton quiet label="Remove" confirmLabel="Remove section" message={`Remove “${section.heading}”?`} onConfirm={() => change(removeSection(request, section.id))} />
            </span>
          </div>
        </>
      )}
    </section>
  );
}

function Approval({ request, change }: { request: HoursRequest; change: Change }) {
  const [name, setName] = useState('');
  const [attested, setAttested] = useState(false);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const blockers = approvalBlockers(request);
  const ready = canExport(request);
  const read = request.sections.filter((s) => s.reviewed).length;

  if (!ready)
    return (
      <aside className="approval" aria-label="Approval">
        <h2>Approval</h2>
        <p>
          {read} of {request.sections.length} sections read
        </p>
        {blockers.length > 0 && (
          <ul className="blockers">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const next = approve(request, name);
            if (!next.approval) return;
            change(next);
            store.record(`${request.title} approved`, href('requests', request.id, { view: 'draft' }), request.isDemo);
          }}
        >
          <label className="check">
            <input type="checkbox" checked={attested} disabled={blockers.length > 0} onChange={(e) => setAttested(e.target.checked)} />
            <span>I have read the whole draft and everything in it is true.</span>
          </label>
          <Field label="Lawyer’s name">{(p) => <input {...p} type="text" autoComplete="name" value={name} disabled={blockers.length > 0} onChange={(e) => setName(e.target.value)} />}</Field>
          <button type="submit" className="btn btn-primary" disabled={blockers.length > 0 || !attested || !name.trim()}>
            Approve the draft
          </button>
        </form>
        <p className="sub">You can copy or export it once it’s approved. If you change anything after that, you’ll need to approve it again.</p>
      </aside>
    );

  return (
    <aside className="approval is-approved" aria-label="Approval">
      <h2>Approved</h2>
      <p>
        {request.approval!.name}, {formatDateTime(request.approval!.at)}
      </p>
      <div className="approval-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            download(requestDocx(request), `${request.title}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
            store.record(`${request.title} exported`, href('requests', request.id, { view: 'draft' }), request.isDemo);
          }}
        >
          Word document
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            navigator.clipboard.writeText(requestText(request)).then(
              () => setCopied('yes'),
              () => setCopied('failed'),
            );
          }}
        >
          Copy the text
        </button>
        <button type="button" className="btn" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>
      <p role="status">{copied === 'yes' ? 'Copied.' : copied === 'failed' ? 'Your browser blocked copying. Use the Word document instead.' : ''}</p>
      {request.status === 'sent' ? (
        <p>
          Recorded as sent.{' '}
          <button type="button" className="btn-quiet" onClick={() => change({ ...request, status: 'approved', updatedAt: new Date().toISOString() })}>
            Undo
          </button>
        </p>
      ) : (
        <p>
          <button
            type="button"
            className="btn-quiet"
            onClick={() => {
              change({ ...request, status: 'sent', updatedAt: new Date().toISOString() });
              store.record(`${request.title} recorded as sent to LAO`, href('requests', request.id, { view: 'draft' }), request.isDemo);
            }}
          >
            Record it as sent to LAO
          </button>
          <span className="sub">Tenths doesn’t send anything. You submit it yourself through Legal Aid Online.</span>
        </p>
      )}
      {request.answers.route === 'discretion' && (
        <p className="sub">
          LAO takes discretion requests on its own form, attached to the account. Use this text to complete it, and tick the discretion box online. <a href={href('rules', 'discretion-tick-box')}>See the rule</a>
        </p>
      )}
    </aside>
  );
}
