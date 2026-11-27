import { useRef } from 'react';
import { Link } from 'react-router';
import { formatMoney, plural } from '../format.ts';
import { useDialog } from '../hooks/useDialog.ts';
import { useAppSelector } from '../store/hooks.ts';
import { selectCartCount, selectCartItems, selectCartSubtotalCents } from '../store/selectors.ts';
import styles from './CartDrawer.module.css';
import { CouponField } from './CouponField.tsx';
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
                  <CouponField />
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
