import { useId } from 'react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { STATES } from '../forms/schemas.ts';
import { cx } from './cx.ts';
import { TextField } from './TextField.tsx';
import ui from './ui.module.css';

interface AddressShape {
  street: string;
  unit: string;
  city: string;
  state: string;
  zip: string;
}

/**
 * Street, unit, city, state and ZIP code, for the checkout and for a saved address. The fields are
 * named as the contract names them, so an error the server puts on `zip` shows on the ZIP code.
 */
export function AddressFields<Values extends AddressShape>({ register, errors }: { register: UseFormRegister<Values>; errors: FieldErrors<Values> }) {
  const id = useId();
  // The five names exist on every form that uses these fields.
  const field = register as unknown as UseFormRegister<AddressShape>;
  const problems = errors as FieldErrors<AddressShape>;
  return (
    <>
      <TextField className={ui.col4} label="Street address" autoComplete="address-line1" registration={field('street')} error={problems.street?.message} />
      <TextField className={ui.col2} label="Apt, suite" autoComplete="address-line2" registration={field('unit')} error={problems.unit?.message} />
      <TextField className={ui.col2} label="City" autoComplete="address-level2" registration={field('city')} error={problems.city?.message} />
      <div className={cx(ui.field, ui.col2, problems.state && ui.invalid)}>
        <label htmlFor={`${id}-state`}>State</label>
        <select id={`${id}-state`} autoComplete="address-level1" {...field('state')}>
          {STATES.map((state) => (
            <option key={state}>{state}</option>
          ))}
        </select>
      </div>
      <TextField className={ui.col2} label="ZIP code" inputMode="numeric" autoComplete="postal-code" registration={field('zip')} error={problems.zip?.message} />
    </>
  );
}
