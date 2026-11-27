import type { Store } from '@reduxjs/toolkit';
import { EMPTY_CART, replaced } from './cartSlice.ts';
import type { CartItem, CartState } from './cartSlice.ts';

/** Where the cart is kept in the browser. The version is part of the key: a new shape gets a new key. */
export const CART_KEY = 'cartworks.cart.v1';

const isItem = (value: unknown): value is CartItem => {
  const item = value as Partial<CartItem> | null;
  return (
    typeof item === 'object'
    && item !== null
    && typeof item.productId === 'number'
    && typeof item.slug === 'string'
    && typeof item.name === 'string'
    && typeof item.image === 'string'
    && (item.color === null || typeof item.color === 'string')
    && typeof item.unitPriceCents === 'number'
    && typeof item.quantity === 'number'
  );
};

/** A stored value as a cart; anything that is not one (edited by hand, cut short, from an old version) is an empty cart. */
function parseCart(value: string | null): CartState {
  try {
    const parsed = JSON.parse(value ?? 'null') as Partial<CartState> | null;
    if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.items) && parsed.items.every(isItem)) {
      return { items: parsed.items, couponCode: typeof parsed.couponCode === 'string' ? parsed.couponCode : null };
    }
  } catch {
    // Not JSON at all.
  }
  return EMPTY_CART;
}

/** The cart the browser kept from the last visit. */
export function loadCart(): CartState {
  return parseCart(localStorage.getItem(CART_KEY));
}

type CartStore = Store<{ cart: CartState }>;

/** Saves the cart whenever it changes. Writing what is already there is skipped: two tabs must not echo each other. */
export function persistCart(store: CartStore): () => void {
  return store.subscribe(() => {
    const value = JSON.stringify(store.getState().cart);
    if (localStorage.getItem(CART_KEY) !== value) {
      localStorage.setItem(CART_KEY, value);
    }
  });
}

/**
 * Keeps this tab's cart equal to the one the other tabs of the shop save. The browser tells every
 * other tab when a tab writes the cart; without listening, each tab would keep the cart it read
 * when it opened and overwrite whatever the others added.
 */
export function syncAcrossTabs(store: CartStore): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === CART_KEY || event.key === null) {
      store.dispatch(replaced(parseCart(event.key === null ? null : event.newValue)));
    }
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
