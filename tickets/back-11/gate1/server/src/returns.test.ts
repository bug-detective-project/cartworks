import { describe, expect, it } from 'vitest';
import { refundCents } from './returns.ts';

const cup = { unitPriceCents: 2200, quantity: 2, discountCents: 440 };

describe('the refund of an order line', () => {
  it('refunds one cup of the mocks: 2119', () => {
    expect(refundCents(cup, 1)).toBe(2119);
  });

  it('refunds both cups: price, minus the whole discount, plus tax', () => {
    expect(refundCents(cup, 2)).toBe(3960 + 277);
  });

  it('refunds an item bought without a coupon with its tax', () => {
    expect(refundCents({ unitPriceCents: 5400, quantity: 1, discountCents: 0 }, 1)).toBe(5778);
  });
});
