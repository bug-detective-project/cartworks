import { describe, expect, it } from 'vitest';
import { applyCoupon, couponMessage } from './coupons.ts';
import type { CouponRule } from './coupons.ts';

const welcome: CouponRule = { kind: 'percent', value: 10, minOrderCents: 0, validUntil: null, onePerCustomer: true, active: true };
const cozy: CouponRule = { kind: 'amount', value: 1500, minOrderCents: 10000, validUntil: '2026-12-31', onePerCustomer: false, active: true };
const first = { subtotalCents: 19100, today: '2026-11-27', previousUses: 0 };

describe('a coupon', () => {
  it('takes 10% of the subtotal', () => {
    expect(applyCoupon(welcome, first)).toEqual({ ok: true, discountCents: 1910 });
  });

  it('takes a fixed amount', () => {
    expect(applyCoupon(cozy, first)).toEqual({ ok: true, discountCents: 1500 });
  });

  it('never takes more than the subtotal', () => {
    const small = { ...cozy, minOrderCents: 0 };
    expect(applyCoupon(small, { ...first, subtotalCents: 900 })).toEqual({ ok: true, discountCents: 900 });
  });

  it('takes everything with a 100% coupon', () => {
    expect(applyCoupon({ ...welcome, value: 100 }, first)).toEqual({ ok: true, discountCents: 19100 });
  });

  it('rounds half a cent of a percentage up', () => {
    expect(applyCoupon(welcome, { ...first, subtotalCents: 1995 })).toEqual({ ok: true, discountCents: 200 });
  });

  it('refuses below the minimum order', () => {
    expect(applyCoupon(cozy, { ...first, subtotalCents: 9999 })).toEqual({ ok: false, reason: 'below_minimum' });
    expect(applyCoupon(cozy, { ...first, subtotalCents: 10000 }).ok).toBe(true);
  });

  it('refuses after the last valid day, accepts on it', () => {
    expect(applyCoupon(cozy, { ...first, today: '2026-12-31' }).ok).toBe(true);
    expect(applyCoupon(cozy, { ...first, today: '2027-01-01' })).toEqual({ ok: false, reason: 'expired' });
  });

  it('refuses a coupon that is not active', () => {
    expect(applyCoupon({ ...welcome, active: false }, first)).toEqual({ ok: false, reason: 'inactive' });
  });

  it('refuses a second use by the same customer', () => {
    expect(applyCoupon(welcome, { ...first, previousUses: 1 })).toEqual({ ok: false, reason: 'already_used' });
  });

  it('accepts a second use when the coupon is not one per customer', () => {
    expect(applyCoupon(cozy, { ...first, previousUses: 3 }).ok).toBe(true);
  });

  it('says why in words the shopper reads', () => {
    expect(couponMessage('already_used', welcome)).toBe('You have already used this coupon.');
    expect(couponMessage('below_minimum', cozy)).toBe('This coupon needs an order of at least $100.00.');
    expect(couponMessage('expired', cozy)).toBe('This coupon has expired.');
    expect(couponMessage('inactive', cozy)).toBe('This coupon is not valid.');
  });
});
