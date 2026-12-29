import { useEffect, useState, type InputHTMLAttributes } from 'react';

type Passthrough = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>;

export function parseNumber(text: string): number | null | 'invalid' {
  const cleaned = text.trim().replace(/,/g, '');
  if (!cleaned) return null;
  return /^-?(\d+\.?\d*|\.\d+)$/.test(cleaned) ? Number(cleaned) : 'invalid';
}

/** Keeps what was typed until it is a number, so "7." is not rewritten mid-keystroke. */
export function NumberInput({
  value,
  onChange,
  ...rest
}: Passthrough & { value: number | null; onChange: (value: number | null) => void }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setText((current) => (parseNumber(current) === value ? current : value === null ? '' : String(value)));
  }, [value]);
  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      className="input-number"
      value={text}
      aria-invalid={invalid || rest['aria-invalid'] || undefined}
      onChange={(event) => {
        setText(event.target.value);
        const parsed = parseNumber(event.target.value);
        setInvalid(parsed === 'invalid');
        if (parsed !== 'invalid') onChange(parsed);
      }}
      onBlur={(event) => {
        if (parseNumber(event.target.value) === 'invalid') {
          setText(value === null ? '' : String(value));
          setInvalid(false);
        }
        rest.onBlur?.(event);
      }}
    />
  );
}

export function DateInput({
  value,
  onChange,
  ...rest
}: Passthrough & { value: string | null; onChange: (value: string | null) => void }) {
  return (
    <input
      {...rest}
      type="date"
      min="2000-01-01"
      max="2100-12-31"
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value || null)}
    />
  );
}

/** Edits locally and saves when the field is left, so typing never triggers a re-check mid-word. */
export function useDraft(value: string, commit: (value: string) => void) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return {
    value: draft,
    onChange: (event: { target: { value: string } }) => setDraft(event.target.value),
    onBlur: () => {
      if (draft !== value) commit(draft);
    },
  };
}
