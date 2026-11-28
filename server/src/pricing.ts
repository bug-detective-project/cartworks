import { installments, shippingCents, taxCents } from './money.ts';
import type { InstallmentPlan } from './money.ts';

export interface QuoteLine {
  unitPriceCents: number;
  quantity: number;
}

export interface Quote {
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  /** The part of the discount that falls on each line, in the order of the lines. */
  lineDiscounts: number[];
  installments: InstallmentPlan[];
}

/**
 * What a cart costs. The discount is shared between the lines in proportion to what each one
 * costs, rounded down, and the cents left over go one by one to the first lines: a later return
 * of one line then knows exactly how much of the coupon it carried.
 */
export function quote(lines: readonly QuoteLine[], discount: number, placedOn: string): Quote {
  const lineTotals = lines.map((line) => line.unitPriceCents * line.quantity);
  const subtotalCents = lineTotals.reduce((sum, value) => sum + value, 0);
  const discountCents = Math.min(Math.max(discount, 0), subtotalCents);
  const lineDiscounts = lineTotals.map((value) => (subtotalCents === 0 ? 0 : Math.floor((discountCents * value) / subtotalCents)));
  let left = discountCents - lineDiscounts.reduce((sum, value) => sum + value, 0);
  for (let index = 0; left > 0; index = (index + 1) % lineDiscounts.length) {
    if (lineDiscounts[index]! < lineTotals[index]!) {
      lineDiscounts[index]! += 1;
      left -= 1;
    }
  }
  const base = subtotalCents - discountCents;
  const shipping = lines.length === 0 ? 0 : shippingCents(base);
  const tax = taxCents(base);
  const totalCents = base + shipping + tax;
  return {
    subtotalCents,
    discountCents,
    shippingCents: shipping,
    taxCents: tax,
    totalCents,
    lineDiscounts,
    installments: installments(totalCents, placedOn),
  };
}
