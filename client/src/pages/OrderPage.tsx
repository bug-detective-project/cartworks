import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { getToday } from '../api/admin.ts';
import { ApiError } from '../api/http.ts';
import { getOrder } from '../api/orders.ts';
import type { Order } from '../api/types.ts';
import { cx } from '../components/cx.ts';
import { Icon } from '../components/Icon.tsx';
import { Pill } from '../components/Pill.tsx';
import { ReturnDialog } from '../components/ReturnDialog.tsx';
import { StatusPill } from '../components/StatusPill.tsx';
import ui from '../components/ui.module.css';
import { addDays, formatDay, formatMoney, formatShortDay } from '../format.ts';
import { useResource } from '../hooks/useResource.ts';
import { RETURN_WINDOW_DAYS } from '../money.ts';
import styles from './OrderPage.module.css';

const STEPS = ['Placed', 'Processing', 'Shipped', 'Delivered'];
const REACHED: Record<Order['status'], number> = { processing: 2, shipped: 3, delivered: 4, canceled: 0 };
const RETURN_LABEL = { requested: 'Requested', approved: 'Approved', refused: 'Refused' } as const;
const RETURN_TONE = { requested: 'warn', approved: 'ok', refused: 'danger' } as const;

const shortDate = (day: string) => `${formatShortDay(day)}, ${day.slice(0, 4)}`;

export function OrderPage() {
  const { id = '' } = useParams();
  const placed = (useLocation().state as { placed?: boolean } | null)?.placed === true;
  const order = useResource(`order:${id}`, (signal) => getOrder(id, signal), { keepPrevious: true });
  // The shop's day, not the browser's: the 30 days of a return are counted by the server's calendar.
  const today = useResource('today', getToday).data?.today;
  const [returning, setReturning] = useState(false);

  if (order.error) {
    const missing = order.error instanceof ApiError && order.error.status === 404;
    return (
      <div className={ui.stack} style={{ justifyItems: 'start' }}>
        <h1>{missing ? 'Order not found' : 'This order could not be loaded'}</h1>
        <Link className={cx(ui.btn, ui.primary)} to="/orders">
          My orders
        </Link>
      </div>
    );
  }
  if (!order.data) {
    return <p className={ui.muted}>Loading…</p>;
  }
  const data = order.data;
  const returnUntil = data.status === 'delivered' && data.deliveredOn ? addDays(data.deliveredOn, RETURN_WINDOW_DAYS) : undefined;
  const somethingLeft = data.items.some((item) => item.returnableQuantity > 0);
  const canReturn = returnUntil !== undefined && today !== undefined && today <= returnUntil && somethingLeft;
  const tooLate = returnUntil !== undefined && today !== undefined && today > returnUntil && somethingLeft;
  const reached = REACHED[data.status];

  return (
    <>
      <nav className={ui.crumbs} aria-label="Breadcrumb">
        <Link to="/orders">My orders</Link>
        <Icon name="right" size={14} />
        <span>{`Order ${data.number}`}</span>
      </nav>
      <div className={ui.stack} style={{ gap: 20 }}>
        {placed && (
          <p className={cx(ui.notice, ui.ok)}>
            <Icon name="check" />
            <span>
              <b>{`Thank you, ${data.customer.name.split(' ')[0]}. Your order is confirmed.`}</b>
              {` We sent the receipt to ${data.customer.email}.`}
            </span>
          </p>
        )}

        <div className={ui.pageTitle} style={{ marginBottom: 0 }}>
          <div>
            <h1>{`Order ${data.number}`}</h1>
            <p className={ui.muted}>{`Placed on ${formatDay(data.placedOn)}`}</p>
            {tooLate && <p className={cx(ui.muted, ui.small)}>{`The ${RETURN_WINDOW_DAYS} days to return this order ended on ${formatDay(returnUntil)}.`}</p>}
          </div>
          <div className={cx(ui.row, ui.wrapRow)}>
            <StatusPill order={data} />
            {canReturn && (
              <button type="button" className={ui.btn} onClick={() => setReturning(true)}>
                <Icon name="undo" />
                Request a return
              </button>
            )}
          </div>
        </div>

        {data.status !== 'canceled' && (
          <section className={cx(ui.card, ui.pad)} aria-label="Progress">
            <ol className={styles.timeline}>
              {STEPS.map((step, index) => (
                <li key={step} className={index < reached ? styles.done : undefined} aria-current={index === reached - 1 ? 'step' : undefined}>
                  <b>{index < reached && <Icon name="check" size={13} />}</b>
                  {step}
                  {index === 0 && <span className={ui.muted}>{formatShortDay(data.placedOn)}</span>}
                  {index === 3 && data.deliveredOn && <span className={ui.muted}>{formatShortDay(data.deliveredOn)}</span>}
                </li>
              ))}
            </ol>
          </section>
        )}

        <div className={styles.columns}>
          <ul className={ui.card} aria-label="Items">
            {data.items.map((item) => (
              <li key={item.id} className={styles.line}>
                <span className={styles.thumb}>
                  <img src={item.image} alt="" />
                </span>
                <div>
                  <b>{item.name}</b>
                  <div className={cx(ui.muted, ui.small)}>{`${item.color ? `${item.color} · ` : ''}Qty ${item.quantity} · ${formatMoney(item.unitPriceCents)} each`}</div>
                </div>
                <div className={styles.total}>{formatMoney(item.unitPriceCents * item.quantity)}</div>
              </li>
            ))}
          </ul>

          <aside className={ui.stack}>
            <section className={cx(ui.card, ui.pad, ui.stack)} aria-label="Payment">
              <h2>Payment</h2>
              <div className={styles.sum}>
                <div>
                  <span className={ui.muted}>Subtotal</span>
                  <span>{formatMoney(data.subtotalCents)}</span>
                </div>
                {data.couponCode && (
                  <div className={styles.discount}>
                    <span>{`Discount (${data.couponCode})`}</span>
                    <span>{`−${formatMoney(data.discountCents)}`}</span>
                  </div>
                )}
                <div>
                  <span className={ui.muted}>Shipping</span>
                  <span>{data.shippingCents === 0 ? 'Free' : formatMoney(data.shippingCents)}</span>
                </div>
                <div>
                  <span className={ui.muted}>Tax</span>
                  <span>{formatMoney(data.taxCents)}</span>
                </div>
                <div className={styles.grand}>
                  <span>Total</span>
                  <span>{formatMoney(data.totalCents)}</span>
                </div>
              </div>
              {data.installments.length > 0 && (
                <>
                  <hr className={ui.divider} />
                  <h3>Pay in 4 schedule</h3>
                  <ol className={ui.stack} style={{ gap: 8 }} aria-label="Pay in 4 schedule">
                    {data.installments.map((part) => (
                      <li key={part.sequence} className={cx(ui.row, ui.between)}>
                        <span className={ui.row} style={{ gap: 8 }}>
                          {shortDate(part.dueOn)}
                          {part.paidOn && <Pill tone="ok">Paid</Pill>}
                        </span>
                        <b>{formatMoney(part.amountCents)}</b>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </section>

            <section className={cx(ui.card, ui.pad, ui.stack)} aria-label="Ship to">
              <h2>Ship to</h2>
              <address className={styles.address}>
                <span>{data.shipTo.name}</span>
                <span>{[data.shipTo.street, data.shipTo.unit].filter(Boolean).join(', ')}</span>
                <span>{`${data.shipTo.city}, ${data.shipTo.state} ${data.shipTo.zip}`}</span>
              </address>
            </section>

            {data.returns.length > 0 && (
              <section className={cx(ui.card, ui.pad, ui.stack)} aria-label="Returns">
                <h2>Returns</h2>
                {data.returns.map((request) => (
                  <div key={request.id} className={ui.stack} style={{ gap: 4 }}>
                    <div className={cx(ui.row, ui.between)}>
                      <Pill tone={RETURN_TONE[request.status]}>{RETURN_LABEL[request.status]}</Pill>
                      <span className={cx(ui.muted, ui.small)}>{shortDate(request.requestedOn)}</span>
                    </div>
                    <b>{request.status === 'refused' ? 'No refund: the shop refused this request' : `Refund of ${formatMoney(request.refundCents)}`}</b>
                    <span className={cx(ui.muted, ui.small)}>{request.reason}</span>
                  </div>
                ))}
              </section>
            )}
          </aside>
        </div>
      </div>

      {returning && (
        <ReturnDialog
          order={data}
          onClose={() => setReturning(false)}
          onRequested={() => {
            setReturning(false);
            order.reload();
          }}
        />
      )}
    </>
  );
}
