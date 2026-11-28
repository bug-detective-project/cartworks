import { describe, expect, it } from 'vitest';
import { CART } from '../test/mockApi.ts';
import { added, removed } from './cartSlice.ts';
import { CART_KEY, loadCart, persistCart } from './cartStorage.ts';
import { createAppStore } from './index.ts';

const stored = () => JSON.parse(localStorage.getItem(CART_KEY) ?? 'null');
describe('the cart in the browser', () => {
  it('saves every change and loads it back', () => {
    const store = createAppStore();
    persistCart(store);
    store.dispatch(added(CART[0]!));
    store.dispatch(added(CART[1]!));
    expect(stored()).toEqual({ items: [CART[0], CART[1]], couponCode: null });
    expect(loadCart()).toEqual({ items: [CART[0], CART[1]], couponCode: null });
    store.dispatch(removed({ productId: 1, color: 'Persimmon' }));
    expect(loadCart().items).toEqual([CART[1]]);
  });

  it('opens with the cart that was saved', () => {
    localStorage.setItem(CART_KEY, JSON.stringify({ items: CART, couponCode: 'WELCOME10' }));
    expect(createAppStore({ cart: loadCart() }).getState().cart).toEqual({ items: CART, couponCode: 'WELCOME10' });
  });

  it('opens with an empty cart when a stored quantity is not a whole number from 1 to 99', () => {
    for (const quantity of [0, -1, 2.5, 1e9, Number.NaN]) {
      localStorage.setItem(CART_KEY, JSON.stringify({ items: [{ ...CART[0]!, quantity }], couponCode: null }));
      expect(loadCart(), String(quantity)).toEqual({ items: [], couponCode: null });
    }
    localStorage.setItem(CART_KEY, JSON.stringify({ items: [{ ...CART[0]!, unitPriceCents: -5 }], couponCode: null }));
    expect(loadCart()).toEqual({ items: [], couponCode: null });
    localStorage.setItem(CART_KEY, JSON.stringify({ items: [{ ...CART[0]!, quantity: 99 }], couponCode: null }));
    expect(loadCart().items).toHaveLength(1);
  });

  it.each(['not json', '{"items":"many"}', '[]', '{"items":[{"productId":"one"}]}', 'null'])('a broken stored value loads as an empty cart: %s', (value) => {
    localStorage.setItem(CART_KEY, value);
    expect(loadCart()).toEqual({ items: [], couponCode: null });
  });
});
