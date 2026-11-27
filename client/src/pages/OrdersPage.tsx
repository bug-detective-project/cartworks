import { Link } from 'react-router';
import { listOrders } from '../api/orders.ts';
import { AccountNav } from '../components/AccountNav.tsx';
import nav from '../components/AccountNav.module.css';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { StatusPill } from '../components/StatusPill.tsx';
import ui from '../components/ui.module.css';
import { formatDay, formatMoney, plural } from '../format.ts';
import { useResource } from '../hooks/useResource.ts';
import { itemCount, paymentLabel } from '../orderStatus.ts';
import styles from './OrdersPage.module.css';

export function OrdersPage() {
  const orders = useResource('orders', listOrders);
  return (
    <div className={nav.shell}>
      <AccountNav />
      <div className={ui.stack}>
        <div>
          <h1>My orders</h1>
          {orders.data && orders.data.length > 0 && <p className={ui.muted}>{plural(orders.data.length, 'order')}</p>}
        </div>
        {orders.error && <p role="alert">Your orders could not be loaded.</p>}
        {orders.data?.length === 0 && (
          <div className={cx(ui.card, ui.pad, ui.stack)} style={{ justifyItems: 'start' }}>
            <p>You have no orders yet.</p>
            <Link className={cx(ui.btn, ui.primary)} to="/">
              Start shopping
            </Link>
          </div>
        )}
        {orders.data && orders.data.length > 0 && (
          <ul className={ui.stack} aria-label="Orders">
            {orders.data.map((order) => (
              <li key={order.id}>
                <Link className={cx(ui.card, styles.order)} to={`/orders/${order.id}`}>
                  <div className={ui.stack} style={{ gap: 8 }}>
                    <div className={cx(ui.row, ui.wrapRow)}>
                      <b>{order.number}</b>
                      <StatusPill order={order} />
                      <span className={cx(ui.muted, ui.small)}>{formatDay(order.placedOn)}</span>
                    </div>
                    <div className={styles.photos}>
                      {order.items.slice(0, 5).map((item) => (
                        <img key={item.id} src={item.image} alt="" />
                      ))}
                    </div>
                  </div>
                  <div className={ui.row}>
                    <span className={ui.stack} style={{ gap: 0 }}>
                      <b>{formatMoney(order.totalCents)}</b>
                      <span className={cx(ui.muted, ui.small)}>{`${plural(itemCount(order), 'item')} · ${paymentLabel(order)}`}</span>
                    </span>
                    <Icon name="right" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
