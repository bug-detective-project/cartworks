import { useState } from 'react';
import { Link } from 'react-router';
import { CartNotices } from '../components/CartNotices.tsx';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { CouponField } from '../components/CouponField.tsx';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { OrderSummary } from '../components/OrderSummary.tsx';
import { Pill } from '../components/Pill.tsx';
import { QuantityStepper } from '../components/QuantityStepper.tsx';
import ui from '../components/ui.module.css';
import { formatMoney, plural } from '../format.ts';
import { useQuote } from '../hooks/useQuote.ts';
import { FREE_SHIPPING_FROM_CENTS, smallestInstallment } from '../money.ts';
import { quantityChanged, removed } from '../store/cartSlice.ts';
import type { CartItem } from '../store/cartSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { selectCartCount, selectCartItems } from '../store/selectors.ts';
import styles from './CartPage.module.css';

export function CartPage() {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const count = useAppSelector(selectCartCount);
  const { quote, error, gone } = useQuote();
  const [removing, setRemoving] = useState<CartItem | null>(null);

  if (items.length === 0) {
    return (
      <div className={ui.stack} style={{ justifyItems: 'start' }}>
        <h1>Your cart</h1>
        <p className={ui.muted}>Your cart is empty</p>
        <Link className={cx(ui.btn, ui.primary)} to="/">
          Continue shopping
        </Link>
      </div>
    );
  }

  const goods = quote ? quote.subtotalCents - quote.discountCents : 0;
  /** What is left of a line's product, when the cart asks for more than that. The same product in two colors is one stock. */
  const short = (item: CartItem): number | undefined => {
    const stock = quote?.lines.find((line) => line.productId === item.productId)?.stock;
    const wanted = items.filter((other) => other.productId === item.productId).reduce((sum, other) => sum + other.quantity, 0);
    return stock !== undefined && wanted > stock ? stock : undefined;
  };
  // The checkout waits while the cart cannot be bought as it is: the server would refuse the order.
  const held = gone.length > 0 || items.some((item) => short(item) !== undefined);
  return (
    <>
      <div className={ui.pageTitle}>
        <div>
          <h1>Your cart</h1>
          <p className={ui.muted}>{plural(count, 'item')}</p>
        </div>
        <Link className={ui.link} to="/">
          Continue shopping
        </Link>
      </div>

      <div className={styles.columns}>
        <div className={ui.stack}>
          <CartNotices />
          {quote && (
            <p className={cx(ui.notice, quote.shippingCents === 0 && ui.ok)}>
              <Icon name="truck" />
              <span>
                {quote.shippingCents === 0
                  ? 'Your order ships free. Orders over $75 always do.'
                  : `Add ${formatMoney(FREE_SHIPPING_FROM_CENTS - goods)} more for free shipping.`}
              </span>
            </p>
          )}
          <ul className={ui.card}>
            {items.map((item) => (
              <li key={`${item.productId}:${item.color ?? ''}`} className={styles.line} data-line>
                <Link className={styles.thumb} to={`/products/${item.slug}`} tabIndex={-1} aria-hidden="true">
                  <img src={item.image} alt="" />
                </Link>
                <div>
                  <h2 className={styles.name}>
                    <Link to={`/products/${item.slug}`}>{item.name}</Link>
                  </h2>
                  <div className={cx(ui.muted, ui.small)}>{`${item.color ? `${item.color} · ` : ''}${formatMoney(item.unitPriceCents)} each`}</div>
                  {gone.includes(item) && <Pill tone="danger">No longer for sale</Pill>}
                  {short(item) !== undefined && <Pill tone="warn">{short(item) === 0 ? 'Sold out: remove it to continue' : `Only ${short(item)} left: lower the quantity`}</Pill>}
                  <div className={styles.controls}>
                    <QuantityStepper
                      small
                      value={item.quantity}
                      label={`Quantity of ${item.name}`}
                      onChange={(quantity) => dispatch(quantityChanged({ productId: item.productId, color: item.color, quantity }))}
                    />
                    <button type="button" className={cx(ui.btn, ui.ghost, ui.sm, ui.danger)} onClick={() => setRemoving(item)}>
                      <Icon name="trash" size={16} />
                      Remove
                    </button>
                  </div>
                </div>
                <div className={styles.total}>{formatMoney(item.unitPriceCents * item.quantity)}</div>
              </li>
            ))}
          </ul>
        </div>

        <aside className={cx(ui.card, ui.pad, ui.stack, styles.summary)} aria-label="Order summary">
          <h2>Order summary</h2>
          <CouponField description={quote?.coupon?.description} />
          <OrderSummary quote={quote} error={error} />
          {quote && (
            <div className={styles.pay4}>
              <Icon name="calendar" />
              <span>
                or 4 payments from <b>{formatMoney(smallestInstallment(quote.totalCents))}</b> with Pay in 4
              </span>
            </div>
          )}
          {held
            ? (
                <button type="button" className={cx(ui.btn, ui.primary, ui.lg, ui.block)} disabled>
                  <Icon name="lock" />
                  Checkout
                </button>
              )
            : (
                <Link className={cx(ui.btn, ui.primary, ui.lg, ui.block)} to="/checkout">
                  <Icon name="lock" />
                  Checkout
                </Link>
              )}
        </aside>
      </div>

      {removing && (
        <ConfirmDialog
          title="Remove this item?"
          confirmLabel="Remove item"
          cancelLabel="Keep it"
          icon="trash"
          danger
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            dispatch(removed({ productId: removing.productId, color: removing.color }));
            setRemoving(null);
          }}
        >
          {removing.name}
        </ConfirmDialog>
      )}
    </>
  );
}
