import { useState } from 'react';
import { Link } from 'react-router';
import { decideReturn, getSummary, listAllOrders, updateOrderStatus } from '../../api/admin.ts';
import { ApiError } from '../../api/http.ts';
import type { Order, OrderStatus } from '../../api/types.ts';
import { DataTable } from '../../components/DataTable.tsx';
import type { Column } from '../../components/DataTable.tsx';
import { cx } from '../../components/cx.ts';
import { Icon } from '../../components/Icon.tsx';
import { StatusPill } from '../../components/StatusPill.tsx';
import ui from '../../components/ui.module.css';
import { formatMoney, formatShortDay, plural } from '../../format.ts';
import { useResource } from '../../hooks/useResource.ts';
import styles from './admin.module.css';

const STATUSES: [OrderStatus, string][] = [
  ['processing', 'Processing'],
  ['shipped', 'Shipped'],
  ['delivered', 'Delivered'],
  ['canceled', 'Canceled'],
];

const date = (day: string) => `${formatShortDay(day)}, ${day.slice(0, 4)}`;

function payment(order: Order): string {
  if (order.paymentPlan === 'full') {
    return 'Paid in full';
  }
  return `Pay in 4 · ${order.installments.filter((part) => part.paidOn).length} of ${order.installments.length}`;
}

export function OrdersTab() {
  const summary = useResource('admin:summary', getSummary, { keepPrevious: true });
  const orders = useResource('admin:orders', listAllOrders, { keepPrevious: true });
  const [problem, setProblem] = useState<string>();

  /** Runs a change and reads everything again, so the numbers of the day follow it. */
  const change = async (run: () => Promise<unknown>) => {
    setProblem(undefined);
    try {
      await run();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'The change could not be saved. Try again.');
    }
    orders.reload();
    summary.reload();
  };

  const columns: Column<Order>[] = [
    { header: 'Order', cell: (order) => <b>{order.number}</b> },
    { header: 'Customer', cell: (order) => order.customer.name },
    { header: 'Placed', cell: (order) => date(order.placedOn) },
    { header: 'Payment', cell: payment },
    {
      header: 'Status',
      cell: (order) => {
        const pending = order.returns.find((request) => request.status === 'requested');
        // A return in progress or done, and a canceled order, are shown; they are not changed from the list.
        if (pending || order.returns.some((request) => request.status === 'approved') || order.status === 'canceled') {
          return (
            <div className={styles.returning}>
              <StatusPill order={order} />
              {pending && (
                <>
                  <span className={cx(ui.muted, ui.small)}>{`Refund of ${formatMoney(pending.refundCents)} · ${pending.reason}`}</span>
                  <span className={ui.row} style={{ gap: 6 }}>
                    <button type="button" className={cx(ui.btn, ui.sm, ui.primary)} onClick={() => void change(() => decideReturn(pending.id, 'approve'))}>
                      Approve return
                    </button>
                    <button type="button" className={cx(ui.btn, ui.sm)} onClick={() => void change(() => decideReturn(pending.id, 'refuse'))}>
                      Refuse return
                    </button>
                  </span>
                </>
              )}
            </div>
          );
        }
        return (
          <select aria-label={`Status of ${order.number}`} value={order.status} onChange={(event) => void change(() => updateOrderStatus(order.id, event.target.value as OrderStatus))}>
            {STATUSES.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        );
      },
    },
    { header: 'Total', align: 'right', cell: (order) => <b>{formatMoney(order.totalCents)}</b> },
    {
      header: 'Open',
      actions: true,
      cell: (order) => (
        <span>
          <Link className={cx(ui.btn, ui.sm)} to={`/orders/${order.id}`}>
            View
          </Link>
        </span>
      ),
    },
  ];

  const numbers = summary.data;
  return (
    <>
      {numbers && (
        <ul className={styles.stats} aria-label="Today">
          <li className={cx(ui.card, styles.stat)}>
            <span className={cx(ui.muted, ui.small)}>Sales today</span>
            <b>{formatMoney(numbers.salesTodayCents)}</b>
            <span className={cx(ui.muted, ui.small)}>{plural(numbers.ordersToday, 'order')}</span>
          </li>
          <li className={cx(ui.card, styles.stat)}>
            <span className={cx(ui.muted, ui.small)}>To ship</span>
            <b>{numbers.toShip}</b>
            <span className={cx(ui.muted, ui.small)}>Orders still processing</span>
          </li>
          <li className={cx(ui.card, styles.stat)}>
            <span className={cx(ui.muted, ui.small)}>Return requests</span>
            <b>{numbers.returnRequests}</b>
            <span className={cx(ui.muted, ui.small)}>Waiting for a decision</span>
          </li>
          <li className={cx(ui.card, styles.stat)}>
            <span className={cx(ui.muted, ui.small)}>Low stock</span>
            <b>{numbers.lowStock}</b>
            <span className={cx(ui.muted, ui.small)}>Products under 5 units</span>
          </li>
        </ul>
      )}
      {problem && (
        <p className={cx(ui.notice, ui.danger)} role="alert" style={{ marginBottom: 16 }}>
          <Icon name="alert" />
          <span>{problem}</span>
        </p>
      )}
      {orders.error && <p role="alert">The orders could not be loaded.</p>}
      {orders.data && <DataTable label="Orders" columns={columns} rows={orders.data} rowKey={(order) => order.id} />}
    </>
  );
}
