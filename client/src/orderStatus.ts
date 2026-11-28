import type { Order } from './api/types.ts';
import type { Tone } from './components/Pill.tsx';

/** What an order is, in one or two words: a return in progress or done says more than "Delivered". */
export function orderStatus(order: Order): { label: string; tone: Tone } {
  if (order.returns.some((request) => request.status === 'requested')) {
    return { label: 'Return requested', tone: 'warn' };
  }
  if (order.returns.some((request) => request.status === 'approved')) {
    return { label: order.items.every((item) => item.returnableQuantity === 0) ? 'Returned' : 'Partly returned', tone: 'warn' };
  }
  switch (order.status) {
    case 'processing':
      return { label: 'Processing', tone: 'info' };
    case 'shipped':
      return { label: 'Shipped', tone: 'info' };
    case 'delivered':
      return { label: 'Delivered', tone: 'ok' };
    case 'canceled':
      return { label: 'Canceled', tone: 'danger' };
  }
}

export const itemCount = (order: Order): number => order.items.reduce((sum, item) => sum + item.quantity, 0);
export const paymentLabel = (order: Order): string => (order.paymentPlan === 'pay_in_4' ? 'Pay in 4' : 'Paid in full');
