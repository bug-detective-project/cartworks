import { describe, expect, it } from 'vitest';
import { CART } from '../test/mockApi.ts';
import { added, removed } from './cartSlice.ts';
import { CART_KEY, loadCart, persistCart, syncAcrossTabs } from './cartStorage.ts';
import { createAppStore } from './index.ts';

const stored = () => JSON.parse(localStorage.getItem(CART_KEY) ?? 'null');
/** What the browser tells this tab when another tab of the shop writes the cart. */
const fromAnotherTab = (value: string | null, key = CART_KEY) => {
  if (key === CART_KEY) {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  }
  window.dispatchEvent(new StorageEvent('storage', { key, newValue: value, storageArea: localStorage }));
};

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

  it('a change made in another tab replaces this tab\'s cart', () => {
    const store = createAppStore();
    persistCart(store);
    syncAcrossTabs(store);
    store.dispatch(added(CART[0]!));

    // The other tab had the Dutch oven too and added the cups.
    fromAnotherTab(JSON.stringify({ items: [CART[0], CART[1]], couponCode: null }));
    expect(store.getState().cart.items).toEqual([CART[0], CART[1]]);

    // Now this tab adds the candles: nothing the other tab did is lost.
    store.dispatch(added(CART[2]!));
    expect(stored().items).toEqual(CART);
  });

  it('follows another tab that emptied the cart', () => {
    const store = createAppStore({ cart: { items: CART, couponCode: null } });
    syncAcrossTabs(store);
    fromAnotherTab(null);
    expect(store.getState().cart.items).toEqual([]);
  });

  it('ignores what another tab writes under other keys', () => {
    const store = createAppStore({ cart: { items: CART, couponCode: null } });
    syncAcrossTabs(store);
    fromAnotherTab('{"items":[]}', 'something-else');
    expect(store.getState().cart.items).toEqual(CART);
  });

  it('does not write back what another tab just wrote: two tabs never echo each other', () => {
    const store = createAppStore();
    persistCart(store);
    syncAcrossTabs(store);
    let writes = 0;
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      writes += 1;
      original.apply(this, args);
    };
    try {
      window.dispatchEvent(new StorageEvent('storage', { key: CART_KEY, newValue: JSON.stringify({ items: [CART[0]], couponCode: null }), storageArea: localStorage }));
      expect(store.getState().cart.items).toEqual([CART[0]]);
      expect(writes).toBeLessThanOrEqual(1);
      const after = writes;
      window.dispatchEvent(new StorageEvent('storage', { key: CART_KEY, newValue: JSON.stringify({ items: [CART[0]], couponCode: null }), storageArea: localStorage }));
      expect(writes).toBe(after);
    } finally {
      Storage.prototype.setItem = original;
    }
  });

  it.each(['not json', '{"items":"many"}', '[]', '{"items":[{"productId":"one"}]}', 'null'])('a broken stored value loads as an empty cart: %s', (value) => {
    localStorage.setItem(CART_KEY, value);
    expect(loadCart()).toEqual({ items: [], couponCode: null });
  });
});
