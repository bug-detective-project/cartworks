import { daysBetween } from './clock.ts';
import { taxCents } from './money.ts';

/** A delivered order may be returned for this many days, the last one included. */
export const RETURN_WINDOW_DAYS = 30;

export type ReturnRefusal = 'not_delivered' | 'too_late' | 'too_many';

/**
 * What the shop gives back for some units of an order line: their price, minus the part of the
 * coupon those units carried (rounded down, in the shopper's favor), plus the tax paid on the rest.
 */
export function refundCents(item: { unitPriceCents: number; quantity: number; discountCents: number }, returned: number): number {
  const discount = Math.floor((item.discountCents * returned) / item.quantity);
  const net = item.unitPriceCents * returned - discount;
  return net + taxCents(net);
}

/**
 * What one request gives back: the refund of each of its lines, and never more than what is left of
 * what the customer paid for the goods (their price, less the coupon, plus the tax; shipping is not
 * given back). Each line rounds its own tax, so without this limit the units of an order sent back
 * one request at a time could add up to a cent more than the order's.
 */
export function requestRefundCents(
  order: { subtotalCents: number; discountCents: number; taxCents: number },
  lines: readonly { item: { unitPriceCents: number; quantity: number; discountCents: number }; returned: number }[],
  /** What the pending and approved requests of the order already give back. */
  alreadyPromisedCents: number,
): number {
  const left = order.subtotalCents - order.discountCents + order.taxCents - alreadyPromisedCents;
  const asked = lines.reduce((sum, line) => sum + refundCents(line.item, line.returned), 0);
  return Math.max(0, Math.min(asked, left));
}

/** Why a return cannot be asked for; undefined when it can. */
export function returnProblem(
  order: { status: string; deliveredOn: string | null },
  /** Per line: how many units go back, how many were bought, how many pending or approved requests already hold. */
  items: readonly { quantity: number; bought: number; alreadyReturned: number }[],
  today: string,
): ReturnRefusal | undefined {
  if (order.status !== 'delivered' || order.deliveredOn === null) {
    return 'not_delivered';
  }
  if (daysBetween(order.deliveredOn, today) > RETURN_WINDOW_DAYS) {
    return 'too_late';
  }
  if (items.length === 0 || items.some((item) => item.quantity < 1 || item.quantity > item.bought - item.alreadyReturned)) {
    return 'too_many';
  }
  return undefined;
}

/** Why a return was refused, as the shopper reads it. */
export function returnMessage(reason: ReturnRefusal): string {
  switch (reason) {
    case 'not_delivered':
      return 'This order can be returned once it is delivered.';
    case 'too_late':
      return `Returns are accepted for ${RETURN_WINDOW_DAYS} days after delivery.`;
    case 'too_many':
      return 'You cannot return more than you bought.';
  }
}
