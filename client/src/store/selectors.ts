import type { CartState } from './cartSlice.ts';

/** The part of the state these selectors read: the header, the drawer and the cart page all use the same ones. */
interface WithCart {
  cart: CartState;
}

export const selectCartItems = (state: WithCart) => state.cart.items;
export const selectCouponCode = (state: WithCart) => state.cart.couponCode;

/** How many things are in the cart: two cups and one pot are 3, not 2. */
export const selectCartCount = (state: WithCart) => state.cart.items.reduce((sum, item) => sum + item.quantity, 0);

export const selectCartSubtotalCents = (state: WithCart) => state.cart.items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
