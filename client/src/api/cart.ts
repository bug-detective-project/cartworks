import type { CartItem } from '../store/cartSlice.ts';
import { request } from './http.ts';
import type { CartLine, CouponCheck, Quote } from './types.ts';

/** What the server needs of a cart line: which product, how many, in which color. Never the price. */
export const toCartLines = (items: CartItem[]): CartLine[] => items.map(({ productId, quantity, color }) => ({ productId, quantity, color }));

export const validateCoupon = (code: string, items: CartLine[]) => request<CouponCheck>('/api/coupons/validate', { method: 'POST', body: { code, items } });
export const quoteCart = (items: CartLine[], couponCode: string | null, signal?: AbortSignal) =>
  request<Quote>('/api/cart/quote', { method: 'POST', body: { items, couponCode }, signal });
