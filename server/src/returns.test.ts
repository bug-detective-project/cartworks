import { describe, expect, it } from 'vitest';
import { RETURN_WINDOW_DAYS, refundCents, requestRefundCents, returnProblem } from './returns.ts';

const cup = { unitPriceCents: 2200, quantity: 2, discountCents: 440 };
const delivered = { status: 'delivered', deliveredOn: '2026-11-03' };
const one = [{ quantity: 1, bought: 2, alreadyReturned: 0 }];

describe('a refund', () => {
  it('refunds one cup of the mocks: 2119', () => {
    expect(refundCents(cup, 1)).toBe(2119);
  });

  it('refunds both cups: price, minus the whole discount, plus tax', () => {
    expect(refundCents(cup, 2)).toBe(3960 + 277);
  });

  it('refunds an item bought without a coupon with its tax', () => {
    expect(refundCents({ unitPriceCents: 5400, quantity: 1, discountCents: 0 }, 1)).toBe(5778);
  });

  it('a request gives back the refund of its lines', () => {
    const order = { subtotalCents: 18300, discountCents: 1830, taxCents: 1153 };
    expect(requestRefundCents(order, [{ item: cup, returned: 1 }], 0)).toBe(2119);
  });

  it('a request never gives back more than is left of what was paid for the goods', () => {
    // Two presses at 39.50: 7900 + 553 of tax. Each alone is 3950 + 277, and the two requests must not add up to 8454.
    const press = { unitPriceCents: 3950, quantity: 2, discountCents: 0 };
    const order = { subtotalCents: 7900, discountCents: 0, taxCents: 553 };
    expect(requestRefundCents(order, [{ item: press, returned: 1 }], 0)).toBe(4227);
    expect(requestRefundCents(order, [{ item: press, returned: 1 }], 4227)).toBe(4226);
  });
});

describe('the rules of a return', () => {
  it('gives 30 days from the delivery', () => {
    expect(RETURN_WINDOW_DAYS).toBe(30);
  });

  it('accepts a delivered order inside the window', () => {
    expect(returnProblem(delivered, one, '2026-11-27')).toBeUndefined();
  });

  it('refuses an order that was not delivered', () => {
    expect(returnProblem({ status: 'processing', deliveredOn: null }, one, '2026-11-27')).toBe('not_delivered');
    expect(returnProblem({ status: 'shipped', deliveredOn: null }, one, '2026-11-27')).toBe('not_delivered');
  });

  it('accepts on the 30th day and refuses on the 31st', () => {
    expect(returnProblem(delivered, one, '2026-12-03')).toBeUndefined();
    expect(returnProblem(delivered, one, '2026-12-04')).toBe('too_late');
  });

  it('refuses more than what is left to return', () => {
    expect(returnProblem(delivered, [{ quantity: 3, bought: 2, alreadyReturned: 0 }], '2026-11-27')).toBe('too_many');
    expect(returnProblem(delivered, [{ quantity: 2, bought: 2, alreadyReturned: 1 }], '2026-11-27')).toBe('too_many');
    expect(returnProblem(delivered, [{ quantity: 1, bought: 2, alreadyReturned: 1 }], '2026-11-27')).toBeUndefined();
  });

  it('refuses a return of nothing', () => {
    expect(returnProblem(delivered, [], '2026-11-27')).toBe('too_many');
    expect(returnProblem(delivered, [{ quantity: 0, bought: 2, alreadyReturned: 0 }], '2026-11-27')).toBe('too_many');
  });
});
