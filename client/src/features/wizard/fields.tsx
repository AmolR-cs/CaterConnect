import type { ReactNode } from 'react';

const inputClasses =
  'h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] px-3.5 text-[15px] text-ink transition-colors placeholder:text-ink-muted/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 aria-[invalid=true]:border-danger';
const textAreaClasses =
  'min-h-28 w-full resize-y rounded-[var(--radius-sm)] border border-[var(--color-input-border)] bg-[var(--color-surface)] px-3.5 py-3 text-[15px] text-ink transition-colors placeholder:text-ink-muted/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 aria-[invalid=true]:border-danger';
const labelClasses = 'mb-1.5 block text-sm font-medium text-ink';
const fieldErrorClasses = 'mt-1.5 text-sm text-danger';
const hintClasses = 'mt-1.5 text-sm text-ink-muted';

interface BaseFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
}

function FieldShell({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: BaseFieldProps & { children: (describedBy: string | undefined) => ReactNode }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className={labelClasses}>
        {label}
        {optional && <span className="font-normal text-ink-muted"> (optional)</span>}
      </label>
      {children(describedBy)}
      {error ? (
        <p id={`${id}-error`} className={fieldErrorClasses} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={hintClasses}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps extends BaseFieldProps {
  type?: 'text' | 'date' | 'number';
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: number | string;
  max?: number | string;
  inputMode?: 'numeric' | 'text';
}

export function TextField({
  id,
  label,
  error,
  hint,
  optional,
  type = 'text',
  value,
  onChange,
  placeholder,
  min,
  max,
  inputMode,
}: TextFieldProps) {
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
      {(describedBy) => (
        <input
          id={id}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          min={min}
          max={max}
          inputMode={inputMode}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={inputClasses}
        />
      )}
    </FieldShell>
  );
}

interface SelectFieldProps extends BaseFieldProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  placeholder: string;
}

export function SelectField({
  id,
  label,
  error,
  hint,
  optional,
  value,
  onChange,
  options,
  placeholder,
}: SelectFieldProps) {
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
      {(describedBy) => (
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={inputClasses}
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

interface TextAreaFieldProps extends BaseFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  rows?: number;
}

export function TextAreaField({
  id,
  label,
  error,
  hint,
  optional,
  value,
  onChange,
  placeholder,
  maxLength,
  rows = 4,
}: TextAreaFieldProps) {
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} optional={optional}>
      {(describedBy) => (
        <textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={textAreaClasses}
        />
      )}
    </FieldShell>
  );
}
