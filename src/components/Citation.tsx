import { cite, type BookRule } from '../rules/rulebook';
import { ExternalLink } from './ui';

export function RuleStatus({ rule }: { rule: BookRule }) {
  if (!rule.active) return <span className="status">Turned off</span>;
  return rule.status === 'verified' ? (
    <span className="status status-verified">Verified</span>
  ) : (
    <span className="status status-needs-review">Needs manual review</span>
  );
}

/** The main source of a rule, as a link to the page it came from. */
export function SourceLink({ rule }: { rule: BookRule }) {
  const source = rule.sources[0] ? cite(rule.sources[0]) : null;
  if (!source) return <span className="muted">No source recorded</span>;
  const label = [source.title, source.locator].filter(Boolean).join(', ');
  return source.url ? <ExternalLink href={source.url}>{label}</ExternalLink> : <>{label}</>;
}
