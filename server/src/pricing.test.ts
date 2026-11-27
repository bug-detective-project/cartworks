import { describe, expect, it } from 'vitest';
import { quote } from './pricing.ts';

const cart = [
  { unitPriceCents: 12900, quantity: 1 },
  { unitPriceCents: 2200, quantity: 2 },
  { unitPriceCents: 1800, quantity: 1 },
];

describe('a quote', () => {
  it('quotes the cart of the mocks', () => {
    const totals = quote(cart, 1910, '2026-11-27');
    expect(totals).toMatchObject({ subtotalCents: 19100, discountCents: 1910, shippingCents: 0, taxCents: 1203, totalCents: 18393 });
    expect(totals.installments.map((part) => part.amountCents)).toEqual([4599, 4598, 4598, 4598]);
    expect(totals.installments.map((part) => part.dueOn)).toEqual(['2026-11-27', '2026-12-11', '2026-12-25', '2027-01-08']);
  });

  it('shares the discount between the lines by their subtotal', () => {
    expect(quote(cart, 1910, '2026-11-27').lineDiscounts).toEqual([1290, 440, 180]);
  });

  it.each([1, 7, 1000, 1500, 19099, 19100])('the line discounts of %i add up to the discount', (discount) => {
    const { lineDiscounts } = quote(cart, discount, '2026-11-27');
    expect(lineDiscounts.reduce((sum, value) => sum + value, 0)).toBe(discount);
    lineDiscounts.forEach((value, index) => expect(value).toBeLessThanOrEqual(cart[index]!.unitPriceCents * cart[index]!.quantity));
  });

  it('gives the leftover cents to the first lines', () => {
    const three = [1000, 1000, 1000].map((unitPriceCents) => ({ unitPriceCents, quantity: 1 }));
    expect(quote(three, 100, '2026-11-27').lineDiscounts).toEqual([34, 33, 33]);
  });

  it('charges shipping below $75 after the discount', () => {
    const totals = quote([{ unitPriceCents: 8000, quantity: 1 }], 1000, '2026-11-27');
    expect(totals).toMatchObject({ subtotalCents: 8000, discountCents: 1000, shippingCents: 695, taxCents: 490, totalCents: 8185 });
  });

  it('never lets the discount pass the subtotal: the total is shipping only', () => {
    const totals = quote([{ unitPriceCents: 900, quantity: 1 }], 1500, '2026-11-27');
    expect(totals).toMatchObject({ subtotalCents: 900, discountCents: 900, shippingCents: 695, taxCents: 0, totalCents: 695 });
  });

  it('quotes an empty cart as nothing to pay', () => {
    const totals = quote([], 0, '2026-11-27');
    expect(totals).toMatchObject({ subtotalCents: 0, discountCents: 0, shippingCents: 0, taxCents: 0, totalCents: 0 });
    expect(totals.lineDiscounts).toEqual([]);
  });
});
