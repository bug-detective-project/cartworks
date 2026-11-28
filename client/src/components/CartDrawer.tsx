import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { toCartLines, validateCoupon } from '../api/cart.ts';
import { ApiError } from '../api/http.ts';
import { formatMoney, plural } from '../format.ts';
import { useDialog } from '../hooks/useDialog.ts';
import { couponSet } from '../store/cartSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { selectCartCount, selectCartItems, selectCartSubtotalCents, selectCouponCode } from '../store/selectors.ts';
import styles from './CartDrawer.module.css';
import couponStyles from './CouponField.module.css';
import { cx } from './cx.ts';
import { Icon } from './Icon.tsx';
import ui from './ui.module.css';

/** The cart at a glance, from any screen. It reads the same cart, through the same selectors, as the header and the cart page. */
export function CartDrawer({ onClose }: { onClose: () => void }) {
  const items = useAppSelector(selectCartItems);
  const count = useAppSelector(selectCartCount);
  const subtotal = useAppSelector(selectCartSubtotalCents);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useDialog<HTMLElement>(onClose, closeButtonRef);
  const dispatch = useAppDispatch();
  const couponCode = useAppSelector(selectCouponCode);

  const [couponError, setCouponError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const applyCoupon = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const wanted = String(new FormData(event.currentTarget).get('code') ?? '').trim();
    if (wanted === '') {
      setCouponError('Enter a coupon code');
      return;
    }
    setChecking(true);
    setCouponError(null);
    try {
      const accepted = await validateCoupon(wanted, toCartLines(items));
      dispatch(couponSet(accepted.code));
    } catch (reason) {
      setCouponError(reason instanceof ApiError ? (reason.fields.code ?? reason.message) : 'The coupon could not be checked. Try again.');
    } finally {
      setChecking(false);
    }
  };
  const removeCoupon = () => {
    setCouponError(null);
    dispatch(couponSet(null));
  };

  return (
    <>
      <div className={ui.scrim} onClick={onClose} />
      <aside ref={drawerRef} className={styles.drawer} role="dialog" aria-modal="true" aria-label="Your cart">
        <header className={styles.head}>
          <h2>
            Your cart <span className={styles.count}>({plural(count, 'item')})</span>
          </h2>
          <button ref={closeButtonRef} type="button" className={cx(ui.btn, ui.ghost, ui.iconOnly)} aria-label="Close cart" onClick={onClose}>
            <Icon name="x" />
          </button>
        </header>
        {items.length === 0
          ? (
              <div className={styles.items}>
                <div className={styles.empty}>
                  <Icon name="cart" size={32} />
                  <p>Your cart is empty</p>
                  <Link className={ui.btn} to="/" onClick={onClose}>
                    Continue shopping
                  </Link>
                </div>
              </div>
            )
          : (
              <>
                <ul className={styles.items}>
                  {items.map((item) => (
                    <li key={`${item.productId}:${item.color ?? ''}`} className={ui.mini}>
                      <span className={ui.thumb}>
                        <img src={item.image} alt="" />
                      </span>
                      <span>
                        <b>{item.name}</b>
                        <br />
                        <span className={ui.muted}>{item.color ? `${item.color} · Qty ${item.quantity}` : `Qty ${item.quantity}`}</span>
                      </span>
                      <b>{formatMoney(item.unitPriceCents * item.quantity)}</b>
                    </li>
                  ))}
                </ul>
                <footer className={styles.foot}>
                  {couponCode
                    ? (
                        <div className={ui.stack} style={{ gap: 8 }}>
                          <span className={ui.label}>Coupon code</span>
                          <div className={couponStyles.applied}>
                            <span className={ui.row} style={{ gap: 8 }}>
                              <Icon name="tag" />
                              <span>{couponCode}</span>
                            </span>
                            <button type="button" className={cx(ui.btn, ui.ghost, ui.sm)} aria-label="Remove coupon" onClick={removeCoupon}>
                              Remove
                            </button>
                          </div>
                        </div>
                      )
                    : (
                        <form className={cx(ui.field, couponError && ui.invalid)} onSubmit={(event) => void applyCoupon(event)} noValidate>
                          <label htmlFor="drawer-coupon">Coupon code</label>
                          <div className={couponStyles.row}>
                            <input id="drawer-coupon" name="code" placeholder="Enter code" autoComplete="off" aria-invalid={couponError ? true : undefined} aria-describedby={couponError ? 'drawer-coupon-error' : undefined} />
                            <button type="submit" className={ui.btn} disabled={checking}>
                              Apply
                            </button>
                          </div>
                          {couponError && (
                            <span id="drawer-coupon-error" className={ui.error} role="alert">
                              <Icon name="alert" size={15} />
                              {couponError}
                            </span>
                          )}
                        </form>
                      )}
                  <div className={cx(ui.row, ui.between)}>
                    <span className={ui.muted}>Subtotal</span>
                    <b className={styles.subtotal}>{formatMoney(subtotal)}</b>
                  </div>
                  <Link className={cx(ui.btn, ui.primary, ui.lg, ui.block)} to="/checkout" onClick={onClose}>
                    <Icon name="lock" />
                    Checkout
                  </Link>
                  <Link className={cx(ui.btn, ui.block)} to="/cart" onClick={onClose}>
                    View cart
                  </Link>
                </footer>
              </>
            )}
      </aside>
    </>
  );
}
