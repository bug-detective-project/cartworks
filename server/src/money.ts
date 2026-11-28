import { addDays } from './clock.ts';

/**
 * The numbers of the shop, in one place. Every amount is whole cents: the database, the API and
 * the screens' state never hold dollars, and only a screen formats them.
 */
export const TAX_RATE_PERCENT = 7;
export const FREE_SHIPPING_FROM_CENTS = 7500;
export const SHIPPING_CENTS = 695;
export const INSTALLMENTS = 4;
export const INSTALLMENT_INTERVAL_DAYS = 14;

/** A percentage of an amount, to the nearest cent, half a cent going up. */
export function percentOf(cents: number, percent: number): number {
  return Math.floor((cents * percent + 50) / 100);
}

/** The sales tax on what the shopper pays for the goods (the subtotal after the discount). */
export function taxCents(base: number): number {
  return percentOf(base, TAX_RATE_PERCENT);
}

/** Shipping is free from $75.00 of goods after the discount. */
export function shippingCents(base: number): number {
  return base >= FREE_SHIPPING_FROM_CENTS ? 0 : SHIPPING_CENTS;
}

export interface InstallmentPlan {
  sequence: number;
  dueOn: string;
  amountCents: number;
}

/**
 * Pay in 4: four payments two weeks apart, the first on the day of the order. A total that does
 * not divide by four leaves cents over, and they go on the first payment, so the four always add
 * up to the total.
 */
export function installments(totalCents: number, placedOn: string): InstallmentPlan[] {
  const each = Math.floor(totalCents / INSTALLMENTS);
  const left = totalCents - each * INSTALLMENTS;
  return Array.from({ length: INSTALLMENTS }, (_, index) => ({
    sequence: index + 1,
    dueOn: addDays(placedOn, index * INSTALLMENT_INTERVAL_DAYS),
    amountCents: index === 0 ? each + left : each,
  }));
}

/** Cents as the shopper reads them: 128460 is $1,284.60. */
export function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}
