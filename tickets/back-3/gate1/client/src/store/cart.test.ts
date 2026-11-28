import { describe, expect, it } from 'vitest';
import { CART } from '../test/mockApi.ts';
import { added, cartReducer, cleared, couponSet, quantityChanged, removed, replaced } from './cartSlice.ts';
import type { CartState } from './cartSlice.ts';
import { selectCartCount, selectCartSubtotalCents } from './selectors.ts';

const full: CartState = { items: CART, couponCode: 'WELCOME10' };
const root = (cart: CartState) => ({ cart });
const [oven, cups] = CART;

describe('the cart', () => {
  it('counts quantities, not lines', () => {
    expect(selectCartCount(root(full))).toBe(4);
    expect(selectCartCount(root({ items: [], couponCode: null }))).toBe(0);
  });

  it('adds up the subtotal in cents', () => {
    expect(selectCartSubtotalCents(root(full))).toBe(19100);
  });

  it('adding the same product and color again raises the quantity', () => {
    const state = cartReducer(full, added({ ...cups!, quantity: 3 }));
    expect(state.items).toHaveLength(3);
    expect(state.items[1]).toMatchObject({ name: 'Stoneware Cup & Saucer', color: 'Lagoon', quantity: 5 });
  });

  it('the same product in another color is another line', () => {
    const state = cartReducer(full, added({ ...cups!, color: 'Sand', quantity: 1 }));
    expect(state.items.map((item) => [item.name, item.color, item.quantity]).slice(1)).toEqual([
      ['Stoneware Cup & Saucer', 'Lagoon', 2],
      ['Beeswax Taper Candles, pair', null, 1],
      ['Stoneware Cup & Saucer', 'Sand', 1],
    ]);
  });

  it('never keeps more than 99 of a line', () => {
    expect(cartReducer(full, added({ ...oven!, quantity: 200 })).items[0]!.quantity).toBe(99);
    expect(cartReducer(full, quantityChanged({ productId: 1, color: 'Persimmon', quantity: 500 })).items[0]!.quantity).toBe(99);
  });

  it('changes a quantity, and a quantity below 1 removes the line', () => {
    expect(cartReducer(full, quantityChanged({ productId: 7, color: 'Lagoon', quantity: 1 })).items[1]!.quantity).toBe(1);
    expect(cartReducer(full, quantityChanged({ productId: 7, color: 'Lagoon', quantity: 0 })).items).toHaveLength(2);
  });

  it('removes one line and leaves the others', () => {
    const state = cartReducer(full, removed({ productId: 1, color: 'Persimmon' }));
    expect(state.items.map((item) => item.productId)).toEqual([7, 20]);
    expect(state.couponCode).toBe('WELCOME10');
  });

  it('removing the last item empties the cart and the coupon', () => {
    const one: CartState = { items: [oven!], couponCode: 'WELCOME10' };
    expect(cartReducer(one, removed({ productId: 1, color: 'Persimmon' }))).toEqual({ items: [], couponCode: null });
  });

  it('sets and clears the coupon, clears everything, and takes a whole new cart', () => {
    expect(cartReducer(full, couponSet('COZY15')).couponCode).toBe('COZY15');
    expect(cartReducer(full, couponSet(null)).couponCode).toBeNull();
    expect(cartReducer(full, cleared())).toEqual({ items: [], couponCode: null });
    expect(cartReducer(full, replaced({ items: [oven!], couponCode: null }))).toEqual({ items: [oven!], couponCode: null });
  });
});
