import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

/**
 * What the shop changed in the cart on its own, for the customer to read: a price that is not the
 * one of when the product was added, a coupon the server stopped accepting. Nothing here is saved;
 * a notice lasts until it is dismissed or the visit ends.
 */
const noticesSlice = createSlice({
  name: 'notices',
  initialState: [] as string[],
  reducers: {
    /** The same notice is kept once, however many screens report it. */
    noticed: (state, action: PayloadAction<string>) => (state.includes(action.payload) ? state : [...state, action.payload]),
    dismissed: () => [],
  },
});

export const { noticed, dismissed } = noticesSlice.actions;
export const noticesReducer = noticesSlice.reducer;
