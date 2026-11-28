import { useId } from 'react';
import type { FormEvent } from 'react';
import { useCoupon } from '../hooks/useCoupon.ts';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import styles from './CouponField.module.css';
import ui from './ui.module.css';

/** The coupon of the cart: a field to apply a code, or the code that is applied with a way to remove it. */
export function CouponField({ description }: { description?: string }) {
  const coupon = useCoupon();
  const id = useId();

  if (coupon.code) {
    return (
      <div className={ui.stack} style={{ gap: 8 }}>
        <span className={ui.label}>Coupon code</span>
        <div className={styles.applied}>
          <span className={ui.row} style={{ gap: 8 }}>
            <Icon name="tag" />
            <span>{description ? `${coupon.code} · ${description}` : coupon.code}</span>
          </span>
          <button type="button" className={cx(ui.btn, ui.ghost, ui.sm)} aria-label="Remove coupon" onClick={coupon.remove}>
            Remove
          </button>
        </div>
      </div>
    );
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void coupon.apply(String(new FormData(event.currentTarget).get('code') ?? ''));
  };
  return (
    <form className={cx(ui.field, coupon.error && ui.invalid)} onSubmit={submit} noValidate>
      <label htmlFor={id}>Coupon code</label>
      <div className={styles.row}>
        <input id={id} name="code" placeholder="Enter code" autoComplete="off" aria-invalid={coupon.error ? true : undefined} aria-describedby={coupon.error ? `${id}-error` : undefined} />
        <button type="submit" className={ui.btn} disabled={coupon.pending}>
          Apply
        </button>
      </div>
      {coupon.error && (
        <span id={`${id}-error`} className={ui.error} role="alert">
          <Icon name="alert" size={15} />
          {coupon.error}
        </span>
      )}
    </form>
  );
}
