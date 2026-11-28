import type { Order } from '../api/types.ts';
import { orderStatus } from '../orderStatus.ts';
import { cx } from './cx.ts';
import ui from './ui.module.css';

export function StatusPill({ order }: { order: Order }) {
  const { label, tone } = orderStatus(order);
  return (
    <span className={cx(ui.pill, tone !== 'neutral' && ui[tone])} data-status={order.status}>
      <span className={ui.dot} />
      {label}
    </span>
  );
}
