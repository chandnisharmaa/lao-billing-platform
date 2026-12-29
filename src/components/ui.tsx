import { Fragment, useId, useState, type ReactNode } from 'react';
import type { FindingLevel } from '../analysis/types';
import { splitBlanks } from '../analysis/blanks';

export const LEVEL_LABEL: Record<FindingLevel, string> = {
  conflict: 'Confirmed rule conflict',
  concern: 'Potential compliance concern',
  suggestion: 'Documentation suggestion',
};

export function LevelShape({ level }: { level: FindingLevel }) {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
      {level === 'conflict' && <rect x="1" y="1" width="10" height="10" fill="currentColor" />}
      {level === 'concern' && <path d="M6 .8 11.5 11H.5z" fill="currentColor" />}
      {level === 'suggestion' && <circle cx="6" cy="6" r="4.4" fill="none" stroke="currentColor" strokeWidth="2" />}
    </svg>
  );
}

export function Level({ level, label }: { level: FindingLevel; label?: string }) {
  return (
    <span className={`level level-${level}`}>
      <LevelShape level={level} />
      {label ?? LEVEL_LABEL[level]}
    </span>
  );
}

/** Renders text with `[fill in: …]` blanks visibly marked. */
export function TextWithBlanks({ text }: { text: string }) {
  return (
    <>
      {splitBlanks(text).map((part, i) => (
        <Fragment key={i}>{part.blank ? <mark className="blank">{part.text}</mark> : part.text}</Fragment>
      ))}
    </>
  );
}

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  wide?: boolean;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
}

export function Field({ label, hint, error, wide, children }: FieldProps) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ');
  return (
    <div className={wide ? 'field field-wide' : 'field'}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {children({ id, 'aria-describedby': describedBy || undefined, 'aria-invalid': error ? true : undefined })}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
  live,
}: {
  tone?: 'info' | 'caution' | 'error' | 'done';
  title?: string;
  children?: ReactNode;
  live?: boolean;
}) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : live ? 'status' : undefined}>
      {title && <p className="notice-title">{title}</p>}
      {children && <div className="notice-body">{children}</div>}
    </div>
  );
}

/** A destructive action that asks again in place, without a pop-up. */
export function ConfirmButton({
  label,
  confirmLabel,
  message,
  onConfirm,
  quiet,
}: {
  label: string;
  confirmLabel: string;
  message: string;
  onConfirm: () => void;
  quiet?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={quiet ? 'btn-quiet btn-danger' : 'btn btn-danger'} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <span className="confirm" role="group" aria-label={message}>
      <span className="confirm-message" role="status">
        {message}
      </span>
      <button
        type="button"
        className="btn btn-danger btn-small"
        autoFocus
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" className="btn btn-small" onClick={() => setAsking(false)}>
        Cancel
      </button>
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <div className="empty-body">{children}</div>}
    </div>
  );
}

export function DemoTag() {
  return <span className="demo-tag">Demonstration</span>;
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}
