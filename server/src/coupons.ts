import { formatMoney, percentOf } from './money.ts';

/** What a coupon takes off and when it may be used. */
export interface CouponRule {
  kind: 'percent' | 'amount';
  /** The percentage, or the amount in cents. */
  value: number;
  minOrderCents: number;
  /** The last day the coupon is good, or null when it never ends. */
  validUntil: string | null;
  onePerCustomer: boolean;
  active: boolean;
}

export type CouponRefusal = 'inactive' | 'expired' | 'below_minimum' | 'already_used';

export type CouponResult = { ok: true; discountCents: number } | { ok: false; reason: CouponRefusal };

/**
 * The one rule of coupons. Checking a code, quoting a cart and placing an order all ask here, so
 * the three can never disagree about whether a coupon applies or how much it takes.
 */
export function applyCoupon(
  coupon: CouponRule,
  context: { subtotalCents: number; today: string; /** Orders of this customer that already used it. */ previousUses: number },
): CouponResult {
  if (!coupon.active) {
    return { ok: false, reason: 'inactive' };
  }
  if (coupon.validUntil !== null && context.today > coupon.validUntil) {
    return { ok: false, reason: 'expired' };
  }
  if (context.subtotalCents < coupon.minOrderCents) {
    return { ok: false, reason: 'below_minimum' };
  }
  if (coupon.onePerCustomer && context.previousUses > 0) {
    return { ok: false, reason: 'already_used' };
  }
  const wanted = coupon.kind === 'percent' ? percentOf(context.subtotalCents, coupon.value) : coupon.value;
  // A coupon never takes more than the goods cost.
  return { ok: true, discountCents: Math.min(wanted, context.subtotalCents) };
}

/** Why a coupon was refused, as the shopper reads it under the field. */
export function couponMessage(reason: CouponRefusal, coupon: CouponRule): string {
  switch (reason) {
    case 'inactive':
      return 'This coupon is not valid.';
    case 'expired':
      return 'This coupon has expired.';
    case 'below_minimum':
      return `This coupon needs an order of at least ${formatMoney(coupon.minOrderCents)}.`;
    case 'already_used':
      return 'You have already used this coupon.';
  }
}

/** What a coupon does, in a few words: "10% off", "$15.00 off". */
export function couponDescription(coupon: Pick<CouponRule, 'kind' | 'value'>): string {
  return coupon.kind === 'percent' ? `${coupon.value}% off` : `${formatMoney(coupon.value)} off`;
}
