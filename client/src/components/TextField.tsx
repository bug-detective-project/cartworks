import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import ui from './ui.module.css';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string;
  /** What React Hook Form's `register` gives for this field. */
  registration: UseFormRegisterReturn;
  error?: string;
  hint?: string;
  className?: string;
}

/** A labeled field with its error under it. The error is tied to the input, so a screen reader reads it with the field. */
export function TextField({ label, registration, error, hint, className, ...input }: Props) {
  const id = useId();
  return (
    <div className={cx(ui.field, error && ui.invalid, className)}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...input} {...registration} />
      {error
        ? (
            <span id={`${id}-error`} className={ui.error}>
              <Icon name="alert" size={15} />
              {error}
            </span>
          )
        : hint && <span className={ui.hint}>{hint}</span>}
    </div>
  );
}
