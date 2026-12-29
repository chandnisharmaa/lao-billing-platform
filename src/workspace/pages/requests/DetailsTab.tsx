import { useState } from 'react';
import { MATTER_TYPES, formatHours, round1 } from '../../../cases/cases';
import { NumberInput, useDraft } from '../../../components/inputs';
import { Field, Notice } from '../../../components/ui';
import { PRACTICE_AREA_LABEL, type HoursRequest, type PracticeArea, type RequestAnswers, type RequestRoute, type WorkItem } from '../../../domain/types';
import { newId } from '../../../persistence/store';
import { useAppState } from '../../../persistence/useStore';
import { reviewAnswers } from '../../../requests/check';
import { sumItems } from '../../../requests/compose';
import { FACTORS, GROUP_LABEL, ROUTES } from '../../../requests/factors';
import { courtLinesFrom, generateDraft, isOutdated, setAnswers, workItemsFrom } from '../../../requests/requests';
import { useRuleBook } from '../../../rules/useRuleBook';
import { go, href } from '../../router';

type Change = (request: HoursRequest) => void;

function LongAnswer({ label, hint, value, onSave, rows = 4 }: { label: string; hint?: string; value: string; onSave: (v: string) => void; rows?: number }) {
  const draft = useDraft(value, onSave);
  return (
    <Field label={label} hint={hint} wide>
      {(p) => <textarea {...p} {...draft} rows={rows} />}
    </Field>
  );
}

function ShortAnswer({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => void }) {
  const draft = useDraft(value, onSave);
  return <Field label={label}>{(p) => <input {...p} type="text" {...draft} />}</Field>;
}

export function DetailsTab({ request, change }: { request: HoursRequest; change: Change }) {
  const { logs } = useAppState();
  const book = useRuleBook();
  const a = request.answers;
  const set = (patch: Partial<RequestAnswers>) => change(setAnswers(request, patch));
  const route = ROUTES[a.route];
  const notes = reviewAnswers(a);
  const over = a.authorizedHours !== null && a.hoursUsed !== null ? round1(a.hoursUsed - a.authorizedHours) : null;
  const usableLogs = logs.filter((l) => !request.caseId || l.caseId === request.caseId);
  const log = logs.find((l) => l.id === request.logId);
  const factors = FACTORS.filter((f) => f.areas.includes(a.area));

  return (
    <div className="form request-form">
      <fieldset>
        <legend>What kind of request is this?</legend>
        <div className="routes">
          {(Object.keys(ROUTES) as RequestRoute[]).map((id) => (
            <label key={id} className="check">
              <input type="radio" name="route" checked={a.route === id} onChange={() => set({ route: id })} />
              <span>
                <strong>{ROUTES[id].label}</strong>
                <span className="sub">{ROUTES[id].use}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="rule-links">
          Rules:{' '}
          {route.ruleIds.map((id, i) => (
            <span key={id}>
              {i > 0 && '; '}
              <a href={href('rules', id)}>{book.get(id)?.name}</a>
            </span>
          ))}
        </p>
      </fieldset>

      <fieldset>
        <legend>Certificate and hours</legend>
        <div className="field-grid">
          <Field label="Area of law">
            {(p) => (
              <select {...p} value={a.area} onChange={(e) => set({ area: e.target.value as PracticeArea, matterType: '', factors: [] })}>
                {Object.entries(PRACTICE_AREA_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Matter type">
            {(p) => (
              <select {...p} value={a.matterType} onChange={(e) => set({ matterType: e.target.value })}>
                <option value="">Choose a matter type</option>
                {MATTER_TYPES[a.area].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            )}
          </Field>
          <ShortAnswer label="Certificate number" value={a.certificateNumber} onSave={(certificateNumber) => set({ certificateNumber })} />
          <Field label="Authorized hours">{(p) => <NumberInput {...p} value={a.authorizedHours} onChange={(authorizedHours) => set({ authorizedHours })} />}</Field>
          <Field label="Hours used">{(p) => <NumberInput {...p} value={a.hoursUsed} onChange={(hoursUsed) => set({ hoursUsed })} />}</Field>
          <Field
            label="Additional hours requested"
            hint={over !== null && over > 0 ? `You are ${formatHours(over)} hours over the authorization.` : undefined}
          >
            {(p) => <NumberInput {...p} value={a.hoursRequested} onChange={(hoursRequested) => set({ hoursRequested })} />}
          </Field>
        </div>
        {a.route === 'discretion' && (
          <Field label="Have you requested every available authorization on this certificate?">
            {(p) => (
              <select {...p} className="narrow" value={a.authorizationsSought} onChange={(e) => set({ authorizationsSought: e.target.value as RequestAnswers['authorizationsSought'] })}>
                <option value="unanswered">Choose an answer</option>
                <option value="yes">Yes</option>
                <option value="no">No, or not sure</option>
              </select>
            )}
          </Field>
        )}
      </fieldset>

      <fieldset>
        <legend>The case</legend>
        <p className="fieldset-hint">Write as you would to LAO. Your sentences go into the draft unchanged.</p>
        <LongAnswer label="Brief description of the case" value={a.narrative} onSave={(narrative) => set({ narrative })} />
        <LongAnswer label="Issues in dispute" rows={3} value={a.issues} onSave={(issues) => set({ issues })} />
        <LongAnswer label="Why the authorized hours were not enough" value={a.whyInsufficient} onSave={(whyInsufficient) => set({ whyInsufficient })} />
      </fieldset>

      <fieldset>
        <legend>What made it more complex</legend>
        <p className="fieldset-hint">
          These are the circumstances in{' '}
          <a href={href('rules', a.area === 'family' ? 'discretion-family-factors' : 'discretion-cyfsa-factors')}>LAO’s guidelines</a>. Tick only those that
          apply, then say how.
        </p>
        {(Object.keys(GROUP_LABEL) as (keyof typeof GROUP_LABEL)[]).map((group) => (
          <div key={group} className="factor-group" role="group" aria-label={GROUP_LABEL[group]}>
            <p className="field-label">{GROUP_LABEL[group]}</p>
            {factors
              .filter((f) => f.group === group)
              .map((f) => {
                const chosen = a.factors.find((x) => x.factorId === f.id);
                return (
                  <div key={f.id} className="factor">
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(chosen)}
                        onChange={(e) =>
                          set({ factors: e.target.checked ? [...a.factors, { factorId: f.id, detail: '' }] : a.factors.filter((x) => x.factorId !== f.id) })
                        }
                      />
                      {f.label}
                    </label>
                    {chosen && (
                      <LongAnswer
                        label={`How this applied: ${f.label.toLowerCase()}`}
                        hint={f.ask}
                        rows={3}
                        value={chosen.detail}
                        onSave={(detail) => set({ factors: a.factors.map((x) => (x.factorId === f.id ? { ...x, detail } : x)) })}
                      />
                    )}
                  </div>
                );
              })}
          </div>
        ))}
        <LongAnswer label="Anything else that made it complex" rows={3} value={a.otherComplexity} onSave={(otherComplexity) => set({ otherComplexity })} />
        <LongAnswer label="Developments you could not have foreseen" hint="What happened, when, and the work it caused." rows={3} value={a.unforeseen} onSave={(unforeseen) => set({ unforeseen })} />
      </fieldset>

      <fieldset>
        <legend>Work completed</legend>
        {usableLogs.length > 0 && (
          <div className="from-log">
            <Field label="Use figures from a work log">
              {(p) => (
                <select {...p} value={request.logId ?? ''} onChange={(e) => change({ ...request, logId: e.target.value || null })}>
                  <option value="">Choose a log</option>
                  {usableLogs.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <button type="button" className="btn btn-small" disabled={!log} onClick={() => log && set({ completed: [...a.completed, ...workItemsFrom(log, newId)] })}>
              Add hours by kind of work
            </button>
            <button
              type="button"
              className="btn btn-small"
              disabled={!log || !courtLinesFrom(log)}
              onClick={() => log && set({ courtAttendances: [a.courtAttendances.trim(), courtLinesFrom(log)].filter(Boolean).join('\n') })}
            >
              Add court attendances
            </button>
          </div>
        )}
        <WorkItems items={a.completed} onChange={(completed) => set({ completed })} empty="No completed work listed." />
        <LongAnswer label="Court attendances" hint="The purpose and outcome of each one. LAO requires this for a discretion request." value={a.courtAttendances} onSave={(courtAttendances) => set({ courtAttendances })} />
        <LongAnswer label="Progress that resulted" rows={3} value={a.progress} onSave={(progress) => set({ progress })} />
      </fieldset>

      <fieldset>
        <legend>Work remaining</legend>
        {route.covers === 'past' && <p className="fieldset-hint">A discretion request covers work already done. Leave this empty unless you need to explain what is left.</p>}
        <WorkItems items={a.remaining} onChange={(remaining) => set({ remaining })} empty="No remaining work listed." />
        <LongAnswer label="Why the remaining work is necessary" rows={3} value={a.whyNecessary} onSave={(whyNecessary) => set({ whyNecessary })} />
      </fieldset>

      <fieldset>
        <legend>Reasons</legend>
        <LongAnswer
          label="Why a reasonable private client of modest means would pay for this work"
          hint="LAO applies this test to every request for more."
          value={a.clientOfModestMeans}
          onSave={(clientOfModestMeans) => set({ clientOfModestMeans })}
        />
      </fieldset>

      <div className="form-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            if (!request.sections.length || isOutdated(request)) change(generateDraft(request));
            go(href('requests', request.id, { view: 'draft' }));
          }}
        >
          {request.sections.length ? (isOutdated(request) ? 'Update the draft' : 'Open the draft') : 'Write the draft'}
        </button>
        <span className="muted">Answers are saved in this browser as you go.</span>
      </div>
      {/* Below the button, because notes come and go as fields are left and must not move it mid-click. */}
      {notes.length > 0 && (
        <Notice tone="caution" title="Worth a look first">
          <ul>
            {notes.map((n) => (
              <li key={n.id}>
                {n.text} {n.ruleId && <a href={href('rules', n.ruleId)}>See the rule</a>}
              </li>
            ))}
          </ul>
        </Notice>
      )}
    </div>
  );
}

function WorkItems({ items, onChange, empty }: { items: WorkItem[]; onChange: (items: WorkItem[]) => void; empty: string }) {
  const patch = (id: string, change: Partial<WorkItem>) => onChange(items.map((i) => (i.id === id ? { ...i, ...change } : i)));
  return (
    <div className="work-items">
      {items.length === 0 && <p className="muted">{empty}</p>}
      {items.map((item, n) => (
        <div key={item.id} className="work-item" role="group" aria-label={`Item ${n + 1}`}>
          <ItemText label="Task" value={item.task} onSave={(task) => patch(item.id, { task })} />
          <Field label="Hours">{(p) => <NumberInput {...p} value={item.hours} onChange={(hours) => patch(item.id, { hours })} />}</Field>
          <ItemText label="Why it was needed, and why it took this long" value={item.reason} onSave={(reason) => patch(item.id, { reason })} />
          <button type="button" className="btn-quiet btn-danger" onClick={() => onChange(items.filter((i) => i.id !== item.id))}>
            Remove<span className="visually-hidden"> item {n + 1}</span>
          </button>
        </div>
      ))}
      <p className="work-total">
        <button type="button" className="btn btn-small" onClick={() => onChange([...items, { id: newId(), task: '', hours: null, reason: '' }])}>
          Add a task
        </button>
        {items.length > 0 && <span>Total {formatHours(sumItems(items))} hours</span>}
      </p>
    </div>
  );
}

function ItemText({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => void }) {
  const [key] = useState(newId);
  const draft = useDraft(value, onSave);
  return <Field label={label}>{(p) => <input key={key} {...p} type="text" {...draft} />}</Field>;
}
