import { taxCents } from './money.ts';

/**
 * What the shop gives back for some units of an order line: their price, minus the part of the
 * coupon those units carried (rounded down, in the shopper's favor), plus the tax paid on the rest.
 */
export function refundCents(item: { unitPriceCents: number; quantity: number; discountCents: number }, returned: number): number {
  const discount = Math.floor((item.discountCents * returned) / item.quantity);
  const net = item.unitPriceCents * returned - discount;
  return net + taxCents(net);
}
