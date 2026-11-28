import type { Quote } from '../api/types.ts';
import { formatMoney, plural } from '../format.ts';
import styles from './OrderSummary.module.css';
import ui from './ui.module.css';

interface Props {
  quote: Quote | undefined;
  /** Why there are no totals to show. */
  error?: string;
  /** "Estimated tax" before there is an address; "Tax" at the checkout. */
  taxLabel?: string;
}

/** The totals of a cart, exactly as the server quoted them. */
export function OrderSummary({ quote, error, taxLabel = 'Estimated tax' }: Props) {
  if (error) {
    return (
      <p className={`${ui.notice} ${ui.danger}`} role="alert">
        {error}
      </p>
    );
  }
  if (!quote) {
    return <p className={ui.muted}>Working out the totals…</p>;
  }
  const count = quote.lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <div className={styles.sum}>
      <div>
        <span className={ui.muted}>{`Subtotal (${plural(count, 'item')})`}</span>
        <span>{formatMoney(quote.subtotalCents)}</span>
      </div>
      {quote.coupon && (
        <div className={styles.discount}>
          <span>{`Discount (${quote.coupon.code})`}</span>
          <span>{`−${formatMoney(quote.discountCents)}`}</span>
        </div>
      )}
      <div>
        <span className={ui.muted}>Shipping</span>
        <span>{quote.shippingCents === 0 ? 'Free' : formatMoney(quote.shippingCents)}</span>
      </div>
      <div>
        <span className={ui.muted}>{taxLabel}</span>
        <span>{formatMoney(quote.taxCents)}</span>
      </div>
      <div className={styles.grand}>
        <span>Total</span>
        <span>{formatMoney(quote.totalCents)}</span>
      </div>
    </div>
  );
}
