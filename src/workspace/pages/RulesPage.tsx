import { useMemo, useState } from 'react';
import { RuleStatus, SourceLink } from '../../components/Citation';
import { DateInput, NumberInput } from '../../components/inputs';
import { ConfirmButton, ExternalLink, Field, Notice } from '../../components/ui';
import { formatDate, today } from '../../deadlines/dates';
import { newId, store } from '../../persistence/store';
import { useAppState } from '../../persistence/useStore';
import {
  CATEGORY_LABEL,
  cite,
  recheckDue,
  searchRules,
  validateRule,
  type BookRule,
  type RuleErrors,
  type RuleFilter,
} from '../../rules/rulebook';
import type { Rule, RuleArea, RuleCategory, RuleEdit, RuleSource } from '../../rules/types';
import { useRuleBook } from '../../rules/useRuleBook';
import type { PageProps } from '../App';
import { plural } from '../format';
import { PageHeader } from '../PageHeader';
import { go, href } from '../router';

const AREA_LABEL: Record<RuleArea, string> = { all: 'All areas', family: 'Family law', 'child-protection': 'Child protection' };

export function RulesPage({ route }: PageProps) {
  const book = useRuleBook();
  if (route.id === 'new') return <RuleForm rule={null} />;
  if (route.id) {
    const rule = book.get(route.id);
    if (!rule)
      return (
        <>
          <PageHeader title="Rule not found" back={{ href: href('rules'), label: 'LAO Billing Rules' }} />
          <p>It may have been a rule you added and later deleted.</p>
        </>
      );
    return route.query.get('edit') ? <RuleForm key={rule.id} rule={rule} /> : <RuleDetail rule={rule} />;
  }
  return <RuleList rules={book.rules} />;
}

function RuleList({ rules }: { rules: BookRule[] }) {
  const { settings } = useAppState();
  const [filter, setFilter] = useState<RuleFilter>({ text: '', category: 'all', area: 'all', status: 'all' });
  const found = useMemo(() => searchRules(rules, filter), [rules, filter]);
  const set = (patch: Partial<RuleFilter>) => setFilter((f) => ({ ...f, ...patch }));
  const now = today();
  const due = rules.filter((r) => r.active && recheckDue(r, now, settings.ruleRecheckMonths)).length;
  const counts = new Map<RuleCategory, number>();
  rules.forEach((r) => counts.set(r.category, (counts.get(r.category) ?? 0) + 1));

  return (
    <>
      <PageHeader
        title="LAO Billing Rules"
        intro="The built-in rules were read in the official LAO sources they link to, on the date shown. They are working summaries, not the rules themselves. Open the source before relying on one."
        actions={
          <a className="btn" href={href('rules', 'new')}>
            Add a rule
          </a>
        }
      />
      {due > 0 && (
        <Notice tone="caution" title={`${plural(due, 'rule is', 'rules are')} due for another look`}>
          They were last checked more than {plural(settings.ruleRecheckMonths, 'month')} ago. LAO may have changed them since.
        </Notice>
      )}
      <div className="toolbar" role="search">
        <Field label="Search the rules">
          {(p) => <input {...p} type="search" value={filter.text} onChange={(e) => set({ text: e.target.value })} />}
        </Field>
        <Field label="Topic">
          {(p) => (
            <select {...p} value={filter.category} onChange={(e) => set({ category: e.target.value as RuleFilter['category'] })}>
              <option value="all">All topics ({rules.length})</option>
              {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label} ({counts.get(value as RuleCategory) ?? 0})
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Area of law">
          {(p) => (
            <select {...p} value={filter.area} onChange={(e) => set({ area: e.target.value as RuleFilter['area'] })}>
              <option value="all">Any</option>
              <option value="family">Family law</option>
              <option value="child-protection">Child protection</option>
            </select>
          )}
        </Field>
        <Field label="Status">
          {(p) => (
            <select {...p} value={filter.status} onChange={(e) => set({ status: e.target.value as RuleFilter['status'] })}>
              <option value="all">Any</option>
              <option value="verified">Verified</option>
              <option value="needs-review">Needs manual review</option>
              <option value="mine">Added or changed by me</option>
            </select>
          )}
        </Field>
      </div>
      <p className="muted" role="status">
        {plural(found.length, 'rule')}
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Rules">
        <table className="data rules-table">
          <thead>
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">Topic</th>
              <th scope="col">Source</th>
              <th scope="col">Last checked</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {found.map((rule) => (
              <tr key={rule.id}>
                <th scope="row">
                  <a href={href('rules', rule.id)}>{rule.name}</a>
                  <span className="sub">
                    {rule.areas.map((a) => AREA_LABEL[a]).join(', ')}
                    {rule.origin === 'custom' && '. Added by you'}
                    {rule.edited && '. Changed by you'}
                  </span>
                </th>
                <td>{CATEGORY_LABEL[rule.category]}</td>
                <td>
                  <SourceLink rule={rule} />
                </td>
                <td className="nowrap">{formatDate(rule.lastVerified, 'short') || <span className="muted">Never</span>}</td>
                <td>
                  <RuleStatus rule={rule} />
                </td>
              </tr>
            ))}
            {found.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  No rule matches. Try fewer words, or a different topic.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

function saveEdit(rule: BookRule, change: Partial<Rule>, active = rule.active) {
  const existing = store.getState().ruleEdits.find((e) => e.id === rule.id);
  const edit: RuleEdit = {
    id: rule.id,
    kind: rule.origin === 'custom' ? 'custom' : 'override',
    rule: { ...existing?.rule, ...change },
    active,
    updatedAt: new Date().toISOString(),
  };
  return store.put('ruleEdits', edit);
}

function RuleDetail({ rule }: { rule: BookRule }) {
  const { settings } = useAppState();
  const now = today();
  return (
    <>
      <PageHeader
        title={rule.name}
        back={{ href: href('rules'), label: 'LAO Billing Rules' }}
        actions={
          <a className="btn" href={href('rules', rule.id, { edit: '1' })}>
            Edit rule
          </a>
        }
      />
      {rule.status === 'needs-review' && (
        <Notice tone="caution" title="Needs manual review">
          {rule.reviewNote || 'Check this against the source before relying on it.'}
        </Notice>
      )}
      {rule.edited && (
        <Notice title="You have changed this rule">
          <p>
            It no longer matches the version this product was published with.{' '}
            <button
              type="button"
              className="btn-quiet"
              onClick={() => {
                void store.remove({ ruleEdits: [rule.id] });
                store.record(`Rule “${rule.name}” restored`, href('rules', rule.id));
              }}
            >
              Restore the published version
            </button>
          </p>
        </Notice>
      )}
      <p className="rule-text">{rule.explanation}</p>
      {rule.table && (
        <div className="table-wrap rule-table" tabIndex={0} role="region" aria-label={rule.name}>
          <table className="data">
            <thead>
              <tr>
                {rule.table.columns.map((c, i) => (
                  <th key={c} scope="col" className={i ? 'num' : undefined}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rule.table.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) =>
                    i ? (
                      <td key={i} className="num">
                        {cell}
                      </td>
                    ) : (
                      <th key={i} scope="row">
                        {cell}
                      </th>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <section className="block">
        <h2>Sources</h2>
        {rule.sources.length === 0 && <p className="muted">No source recorded.</p>}
        <ul className="sources">
          {rule.sources.map((source, i) => {
            const c = cite(source);
            return (
              <li key={i}>
                <p>
                  {c.url ? <ExternalLink href={c.url}>{c.title}</ExternalLink> : c.title}
                  {c.locator && `, ${c.locator}`}
                  {c.documentDate && <span className="sub">{c.documentDate}</span>}
                </p>
                {c.quote && <blockquote>“{c.quote}”</blockquote>}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="block">
        <h2>Details</h2>
        <dl className="facts">
          <div>
            <dt>Status</dt>
            <dd>
              <RuleStatus rule={rule} />
            </dd>
          </div>
          <div>
            <dt>Last checked</dt>
            <dd>
              {formatDate(rule.lastVerified) || 'Never'}
              {recheckDue(rule, now, settings.ruleRecheckMonths) && <span className="sub">Due for another look</span>}
            </dd>
          </div>
          <div>
            <dt>Topic</dt>
            <dd>{CATEGORY_LABEL[rule.category]}</dd>
          </div>
          <div>
            <dt>Area of law</dt>
            <dd>{rule.areas.map((a) => AREA_LABEL[a]).join(', ')}</dd>
          </div>
          <div>
            <dt>Applies to</dt>
            <dd>{rule.appliesTo || 'Not recorded'}</dd>
          </div>
        </dl>
      </section>
      <section className="block">
        <h2>Keep it current</h2>
        <p className="fieldset-hint">Open the source, compare the wording, then record what you found. Log reviews follow your changes straight away.</p>
        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              void saveEdit(rule, { status: 'verified', lastVerified: now, reviewNote: '' });
              store.record(`Rule “${rule.name}” checked against its source`, href('rules', rule.id));
            }}
            disabled={!rule.sources.some((s) => cite(s).url)}
          >
            I checked it today and it matches
          </button>
          {rule.status === 'verified' && (
            <button type="button" className="btn" onClick={() => void saveEdit(rule, { status: 'needs-review', reviewNote: 'Marked for review by you.' })}>
              Mark for manual review
            </button>
          )}
          <button type="button" className="btn" onClick={() => void saveEdit(rule, {}, !rule.active)}>
            {rule.active ? 'Turn off this rule' : 'Turn on this rule'}
          </button>
          {rule.origin === 'custom' && (
            <ConfirmButton
              label="Delete rule"
              confirmLabel="Delete"
              message="Delete this rule?"
              onConfirm={() => {
                void store.remove({ ruleEdits: [rule.id] });
                go(href('rules'));
              }}
            />
          )}
        </div>
      </section>
    </>
  );
}

const PARAM_LABEL: Record<string, string> = {
  thresholdHours: 'Hours at which times of day are required',
  maxHours: 'Maximum hours',
  trialWeight: 'Weight of each hour at trial',
  hoursEach: 'Hours for each item',
  divisor: 'Actual hours for each counted hour',
  monthsAfterAnniversary: 'Months after each anniversary',
  daysBefore: 'Days before',
  days: 'Days',
  expiryDays: 'Days until an unacknowledged certificate expires',
};

function RuleForm({ rule }: { rule: BookRule | null }) {
  const custom = rule?.sources.find((s) => s.documentId === 'custom');
  const [draft, setDraft] = useState({
    name: rule?.name ?? '',
    category: rule?.category ?? ('dockets' as RuleCategory),
    explanation: rule?.explanation ?? '',
    area: (rule?.areas.length === 1 ? rule.areas[0]! : 'all') as RuleArea,
    appliesTo: rule?.appliesTo ?? '',
    status: rule?.status ?? ('needs-review' as Rule['status']),
    reviewNote: rule?.reviewNote ?? '',
    lastVerified: rule?.lastVerified ?? null,
    sourceTitle: custom?.title ?? '',
    sourceUrl: custom?.url ?? '',
    sourceLocator: custom?.locator ?? '',
    params: rule?.params ?? {},
  });
  const [errors, setErrors] = useState<RuleErrors>({});
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));
  const builtIn = rule?.origin === 'built-in';
  const back = rule ? href('rules', rule.id) : href('rules');

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const own: RuleSource[] =
      draft.sourceTitle || draft.sourceUrl || draft.sourceLocator
        ? [{ documentId: 'custom', title: draft.sourceTitle || draft.sourceUrl, url: draft.sourceUrl.trim(), locator: draft.sourceLocator }]
        : [];
    const change: Partial<Rule> = {
      name: draft.name.trim(),
      category: draft.category,
      explanation: draft.explanation.trim(),
      areas: draft.area === 'all' && rule && rule.areas.length > 1 ? rule.areas : [draft.area],
      appliesTo: draft.appliesTo.trim(),
      status: draft.status,
      reviewNote: draft.status === 'needs-review' ? draft.reviewNote.trim() : '',
      lastVerified: draft.lastVerified,
      sources: [...(rule?.sources.filter((s) => s.documentId !== 'custom') ?? []), ...own],
      ...(Object.keys(draft.params).length ? { params: draft.params } : {}),
    };
    const found = validateRule(change as Rule, today());
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    const id = rule?.id ?? newId();
    if (rule) void saveEdit(rule, change);
    else void store.put('ruleEdits', { id, kind: 'custom', rule: { ...change, tags: [] }, active: true, updatedAt: new Date().toISOString() });
    store.record(rule ? `Rule “${change.name}” changed` : `Rule “${change.name}” added`, href('rules', id));
    go(href('rules', id));
  };

  return (
    <>
      <PageHeader title={rule ? 'Edit rule' : 'Add a rule'} back={{ href: back, label: rule ? rule.name : 'LAO Billing Rules' }} />
      <form className="form" onSubmit={save} noValidate>
        {builtIn && <Notice>You are changing your own copy of a published rule. You can restore the published version at any time.</Notice>}
        <div className="field-grid">
          <Field label="Name" error={errors.name} wide>
            {(p) => <input {...p} type="text" required value={draft.name} onChange={(e) => set({ name: e.target.value })} />}
          </Field>
        </div>
        <Field label="Explanation" error={errors.explanation} wide>
          {(p) => <textarea {...p} required rows={4} value={draft.explanation} onChange={(e) => set({ explanation: e.target.value })} />}
        </Field>
        <div className="field-grid form-gap">
          <Field label="Topic">
            {(p) => (
              <select {...p} value={draft.category} onChange={(e) => set({ category: e.target.value as RuleCategory })}>
                {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Area of law">
            {(p) => (
              <select {...p} value={draft.area} onChange={(e) => set({ area: e.target.value as RuleArea })}>
                {rule && rule.areas.length > 1 ? (
                  <option value="all">{rule.areas.map((a) => AREA_LABEL[a]).join(' and ')}</option>
                ) : (
                  <option value="all">All areas</option>
                )}
                <option value="family">Family law</option>
                <option value="child-protection">Child protection</option>
              </select>
            )}
          </Field>
          <Field label="Applies to" hint="For example, certificates issued after a date.">
            {(p) => <input {...p} type="text" value={draft.appliesTo} onChange={(e) => set({ appliesTo: e.target.value })} />}
          </Field>
        </div>
        {Object.keys(draft.params).length > 0 && (
          <fieldset>
            <legend>Numbers used by the checks</legend>
            <div className="field-grid">
              {Object.entries(draft.params).map(([name, value]) => (
                <Field key={name} label={PARAM_LABEL[name] ?? name}>
                  {(p) => <NumberInput {...p} value={value} onChange={(v) => v !== null && v >= 0 && set({ params: { ...draft.params, [name]: v } })} />}
                </Field>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset>
          <legend>{builtIn ? 'Another source (optional)' : 'Source'}</legend>
          <div className="field-grid">
            <Field label="Document or page title">
              {(p) => <input {...p} type="text" value={draft.sourceTitle} onChange={(e) => set({ sourceTitle: e.target.value })} />}
            </Field>
            <Field label="Web address" error={errors.url}>
              {(p) => <input {...p} type="url" value={draft.sourceUrl} onChange={(e) => set({ sourceUrl: e.target.value })} />}
            </Field>
            <Field label="Section and page">
              {(p) => <input {...p} type="text" value={draft.sourceLocator} onChange={(e) => set({ sourceLocator: e.target.value })} />}
            </Field>
          </div>
        </fieldset>
        <fieldset>
          <legend>Verification</legend>
          <div className="field-grid">
            <Field label="Status" hint="Only a verified rule can support a “confirmed” flag.">
              {(p) => (
                <select {...p} value={draft.status} onChange={(e) => set({ status: e.target.value as Rule['status'] })}>
                  <option value="needs-review">Needs manual review</option>
                  <option value="verified">Verified against the source</option>
                </select>
              )}
            </Field>
            <Field label="Last checked" error={errors.lastVerified}>
              {(p) => <DateInput {...p} value={draft.lastVerified} onChange={(v) => set({ lastVerified: v })} />}
            </Field>
            {draft.status === 'needs-review' && (
              <Field label="What needs checking">
                {(p) => <input {...p} type="text" value={draft.reviewNote} onChange={(e) => set({ reviewNote: e.target.value })} />}
              </Field>
            )}
          </div>
        </fieldset>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            Save rule
          </button>
          <a className="btn" href={back}>
            Cancel
          </a>
        </div>
      </form>
    </>
  );
}
