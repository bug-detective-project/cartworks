import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { cartReducer } from './cartSlice.ts';
import { noticesReducer } from './noticesSlice.ts';
import { sessionReducer } from './sessionSlice.ts';

const reducer = combineReducers({ cart: cartReducer, session: sessionReducer, notices: noticesReducer });

export type RootState = ReturnType<typeof reducer>;

/** The state of the shop in the browser: the cart and who is signed in. Everything else is asked to the server. */
export function createAppStore(preloadedState?: Partial<RootState>) {
  return configureStore({ reducer, preloadedState });
}

export type AppStore = ReturnType<typeof createAppStore>;
export type AppDispatch = AppStore['dispatch'];
