import { forwardRef, useEffect, useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { parseNumberInput } from '@/lib/money';
import { useI18n } from '@/i18n/I18nProvider';
import type { FieldErrors } from '@/lib/validation';

export interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: (id: string, describedBy: string | undefined, invalid: boolean) => ReactNode;
}

/** Label + control + hint/error wrapper with proper a11y wiring. */
export function Field({ label, hint, error, required, className, children }: FieldProps) {
  const id = useId();
  const descId = `${id}-desc`;
  const hasDesc = !!(error || hint);
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
          {required && <span className="ms-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children(id, hasDesc ? descId : undefined, !!error)}
      {error ? (
        <p id={descId} role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : hint ? (
        <p id={descId} className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Helper hook that turns validation errors (translation keys) into messages. */
export function useFieldError(errors: FieldErrors) {
  const { t } = useI18n();
  return (path: string): string | null => {
    const e = errors[path];
    return e ? t(e.key, e.params) : null;
  };
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ className, invalid, ...rest }, ref) {
    return <input ref={ref} aria-invalid={invalid || undefined} className={cn('input', invalid && 'input-error', className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...rest }, ref) {
    return <textarea ref={ref} aria-invalid={invalid || undefined} className={cn('input min-h-[72px] resize-y', invalid && 'input-error', className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ className, invalid, children, ...rest }, ref) {
    return (
      <select ref={ref} aria-invalid={invalid || undefined} className={cn('input cursor-pointer pe-8', invalid && 'input-error', className)} {...rest}>
        {children}
      </select>
    );
  },
);

interface NumberInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onValueChange: (v: number) => void;
  invalid?: boolean;
}

/**
 * Text-based numeric input: accepts Arabic-Indic digits and comma decimals,
 * keeps the user's raw text while typing, and reports NaN for invalid input
 * so the validation layer can flag it.
 */
export function NumberInput({ value, onValueChange, invalid, className, onBlur, ...rest }: NumberInputProps) {
  const [text, setText] = useState(() => (Number.isFinite(value) ? String(value) : ''));

  useEffect(() => {
    const parsed = parseNumberInput(text);
    const same = parsed === value || (parsed === null && !Number.isFinite(value)) || (parsed === null && value === 0 && text === '');
    if (!same) setText(Number.isFinite(value) ? String(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      dir="ltr"
      aria-invalid={invalid || undefined}
      className={cn('input tabular-nums', invalid && 'input-error', className)}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const parsed = parseNumberInput(raw);
        onValueChange(parsed === null ? (raw.trim() === '' ? 0 : NaN) : parsed);
      }}
      onBlur={(e) => {
        if (text.trim() === '') setText('0');
        onBlur?.(e);
      }}
      {...rest}
    />
  );
}
