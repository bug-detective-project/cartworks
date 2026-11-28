import { useState } from 'react';
import type { FormEvent } from 'react';
import { createCoupon, deleteCoupon, getToday, listCoupons } from '../../api/admin.ts';
import { ApiError } from '../../api/http.ts';
import type { Coupon } from '../../api/types.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { DataTable } from '../../components/DataTable.tsx';
import type { Column } from '../../components/DataTable.tsx';
import { cx } from '../../components/cx.ts';
import { Icon } from '../../components/Icon.tsx';
import { Pill } from '../../components/Pill.tsx';
import ui from '../../components/ui.module.css';
import { formatMoney, formatShortDay } from '../../format.ts';
import { useResource } from '../../hooks/useResource.ts';
import { parseMoney } from '../../money.ts';
import styles from './admin.module.css';

const date = (day: string) => `${formatShortDay(day)}, ${day.slice(0, 4)}`;

/** When a coupon may be used, in a few words. */
function rules(coupon: Coupon, today: string): string {
  const ended = coupon.validUntil !== null && coupon.validUntil < today;
  const parts = [
    coupon.minOrderCents > 0 && `orders over ${formatMoney(coupon.minOrderCents)}`,
    coupon.validUntil !== null && `${ended ? 'ended' : 'until'} ${date(coupon.validUntil)}`,
    coupon.onePerCustomer && 'one per customer',
  ].filter(Boolean);
  const text = parts.join(' · ');
  return text === '' ? 'Any order' : text[0]!.toUpperCase() + text.slice(1);
}

export function CouponsTab() {
  const coupons = useResource('admin:coupons', listCoupons, { keepPrevious: true });
  const today = useResource('today', getToday).data?.today ?? '';
  const [deleting, setDeleting] = useState<Coupon | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const code = String(data.get('code')).trim().toUpperCase();
    const kind = data.get('kind') === 'amount' ? 'amount' : 'percent';
    const typed = String(data.get('value')).trim();
    const value = kind === 'amount' ? parseMoney(typed) : /^\d{1,3}$/.test(typed) ? Number(typed) : undefined;
    const minimum = String(data.get('minOrder')).trim();
    const minOrderCents = minimum === '' ? 0 : parseMoney(minimum);
    const found: Record<string, string> = {};
    if (!/^[A-Z0-9]{3,20}$/.test(code)) {
      found.code = 'Use 3 to 20 letters and digits';
    }
    if (value === undefined || value < 1 || (kind === 'percent' && value > 100)) {
      found.value = kind === 'percent' ? 'Enter a percentage from 1 to 100' : 'Enter an amount like 15.00';
    }
    if (minOrderCents === undefined) {
      found.minOrderCents = 'Enter an amount like 100.00';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      return;
    }
    setSending(true);
    try {
      await createCoupon({ code, kind, value: value!, minOrderCents: minOrderCents!, validUntil: String(data.get('validUntil')) || null, onePerCustomer: data.get('onePerCustomer') === 'on' });
      form.reset();
      coupons.reload();
    } catch (error) {
      setErrors(error instanceof ApiError && Object.keys(error.fields).length > 0 ? error.fields : { form: error instanceof ApiError ? error.message : 'The coupon could not be created. Try again.' });
    } finally {
      setSending(false);
    }
  };

  const field = (name: string) => ({ 'aria-invalid': errors[name] ? true : undefined, 'aria-describedby': errors[name] ? `coupon-${name}-error` : undefined }) as const;
  const error = (name: string) =>
    errors[name] && (
      <span id={`coupon-${name}-error`} className={ui.error}>
        <Icon name="alert" size={15} />
        {errors[name]}
      </span>
    );

  const columns: Column<Coupon>[] = [
    { header: 'Code', cell: (coupon) => <b>{coupon.code}</b> },
    { header: 'Discount', cell: (coupon) => coupon.description },
    { header: 'Rules', cell: (coupon) => rules(coupon, today) },
    { header: 'Used', align: 'right', cell: (coupon) => coupon.uses },
    {
      header: 'Status',
      cell: (coupon) => {
        const works = coupon.active && (coupon.validUntil === null || coupon.validUntil >= today);
        return (
          <Pill tone={works ? 'ok' : 'neutral'} dot>
            {works ? 'Active' : 'Expired'}
          </Pill>
        );
      },
    },
    {
      header: 'Actions',
      actions: true,
      cell: (coupon) => (
        <span>
          <button type="button" className={cx(ui.btn, ui.sm, ui.ghost, ui.danger, ui.iconOnly)} aria-label={`Delete ${coupon.code}`} onClick={() => setDeleting(coupon)}>
            <Icon name="trash" size={16} />
          </button>
        </span>
      ),
    },
  ];

  return (
    <div className={styles.columns}>
      <div>
        {coupons.error && <p role="alert">The coupons could not be loaded.</p>}
        {coupons.data && <DataTable label="Coupons" columns={columns} rows={coupons.data} rowKey={(coupon) => coupon.id} />}
      </div>

      <form className={cx(ui.card, ui.pad, ui.stack)} aria-label="New coupon" onSubmit={(event) => void submit(event)} noValidate>
        <h2>New coupon</h2>
        <div className={cx(ui.field, errors.code && ui.invalid)}>
          <label htmlFor="coupon-code">Code</label>
          <input id="coupon-code" name="code" placeholder="SPRING10" autoComplete="off" style={{ textTransform: 'uppercase' }} {...field('code')} />
          {error('code')}
        </div>
        <div className={ui.formGrid}>
          <div className={cx(ui.field, ui.col3)}>
            <label htmlFor="coupon-kind">Type</label>
            <select id="coupon-kind" name="kind">
              <option value="percent">Percent off</option>
              <option value="amount">Amount off</option>
            </select>
          </div>
          <div className={cx(ui.field, ui.col3, errors.value && ui.invalid)}>
            <label htmlFor="coupon-value">Value</label>
            <input id="coupon-value" name="value" inputMode="decimal" placeholder="10" {...field('value')} />
            {error('value')}
          </div>
          <div className={cx(ui.field, ui.col3, errors.minOrderCents && ui.invalid)}>
            <label htmlFor="coupon-minimum">Minimum order</label>
            <input id="coupon-minimum" name="minOrder" inputMode="decimal" placeholder="0.00" {...field('minOrderCents')} />
            {error('minOrderCents')}
          </div>
          <div className={cx(ui.field, ui.col3, errors.validUntil && ui.invalid)}>
            <label htmlFor="coupon-until">Valid until</label>
            <input id="coupon-until" name="validUntil" type="date" {...field('validUntil')} />
            {error('validUntil')}
          </div>
        </div>
        <label className={ui.row}>
          <input type="checkbox" name="onePerCustomer" />
          One use per customer
        </label>
        {errors.form && (
          <p className={cx(ui.notice, ui.danger)} role="alert">
            {errors.form}
          </p>
        )}
        <button type="submit" className={cx(ui.btn, ui.primary)} disabled={sending}>
          <Icon name="plus" />
          Create coupon
        </button>
      </form>

      {deleting && (
        <ConfirmDialog
          title="Delete this coupon?"
          confirmLabel="Delete coupon"
          icon="trash"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            const { id } = deleting;
            setDeleting(null);
            void deleteCoupon(id).then(coupons.reload, coupons.reload);
          }}
        >
          {`${deleting.code} stops working at once. Orders that used it keep their discount.`}
        </ConfirmDialog>
      )}
    </div>
  );
}
