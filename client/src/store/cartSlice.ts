import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

/** A line of the cart. Name, photo and price are what the shop showed when it was added; the server prices the cart again. */
export interface CartItem {
  productId: number;
  slug: string;
  name: string;
  image: string;
  color: string | null;
  unitPriceCents: number;
  quantity: number;
}

export interface CartState {
  items: CartItem[];
  couponCode: string | null;
}

/** A product in one color is one line; the same product in another color is another. */
export interface LineKey {
  productId: number;
  color: string | null;
}

export const MAX_QUANTITY = 99;
export const EMPTY_CART: CartState = { items: [], couponCode: null };

const sameLine = (item: LineKey, key: LineKey) => item.productId === key.productId && item.color === key.color;
const within = (quantity: number) => Math.min(quantity, MAX_QUANTITY);

const cartSlice = createSlice({
  name: 'cart',
  initialState: EMPTY_CART,
  reducers: {
    added(state, action: PayloadAction<CartItem>) {
      const line = state.items.find((item) => sameLine(item, action.payload));
      if (line) {
        line.quantity = within(line.quantity + action.payload.quantity);
      } else {
        state.items.push({ ...action.payload, quantity: within(action.payload.quantity) });
      }
    },
    quantityChanged(state, action: PayloadAction<LineKey & { quantity: number }>) {
      const line = state.items.find((item) => sameLine(item, action.payload));
      if (line && action.payload.quantity >= 1) {
        line.quantity = within(action.payload.quantity);
      } else {
        cartSlice.caseReducers.removed(state, action);
      }
    },
    removed(state, action: PayloadAction<LineKey>) {
      state.items = state.items.filter((item) => !sameLine(item, action.payload));
      // A coupon belongs to a cart with something in it.
      if (state.items.length === 0) {
        state.couponCode = null;
      }
    },
    /** The server priced the cart: each line takes the name and the price of today. */
    repriced(state, action: PayloadAction<(LineKey & { name: string; unitPriceCents: number })[]>) {
      for (const priced of action.payload) {
        const line = state.items.find((item) => sameLine(item, priced));
        if (line) {
          line.name = priced.name;
          line.unitPriceCents = priced.unitPriceCents;
        }
      }
    },
    couponSet(state, action: PayloadAction<string | null>) {
      state.couponCode = action.payload;
    },
    cleared: () => EMPTY_CART,
    /** The whole cart at once: what another tab of the shop just saved. */
    replaced: (_state, action: PayloadAction<CartState>) => action.payload,
  },
});

export const { added, quantityChanged, removed, repriced, couponSet, cleared, replaced } = cartSlice.actions;
export const cartReducer = cartSlice.reducer;
