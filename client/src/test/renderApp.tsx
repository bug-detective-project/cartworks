import { render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router';
import { expect } from 'vitest';
import { App } from '../App.tsx';
import type { User } from '../api/types.ts';
import { CART_KEY, loadCart } from '../store/cartStorage.ts';
import type { CartItem } from '../store/cartSlice.ts';
import { createAppStore } from '../store/index.ts';
import { CATEGORIES, TODAY, mockApi, refusal } from './mockApi.ts';
import type { MockRoute } from './mockApi.ts';

interface Options {
  /** Who is signed in; a guest when left out. */
  user?: User | null;
  /** What is in the cart when the app opens. */
  cart?: CartItem[];
  couponCode?: string | null;
  /** Routes of the API beyond the ones every screen uses (the session, the departments, the day). */
  routes?: Record<string, MockRoute>;
}

/** Shows where the app is, so a test can tell a navigation happened. */
function Location() {
  const location = useLocation();
  return <span data-testid="location">{`${location.pathname}${location.search}`}</span>;
}

/** Renders the whole app at an address, over a mocked API, and waits until it knows who is signed in. */
export async function renderApp(path = '/', options: Options = {}) {
  if (options.cart) {
    localStorage.setItem(CART_KEY, JSON.stringify({ items: options.cart, couponCode: options.couponCode ?? null }));
  }
  const api = mockApi({
    'GET /api/me': () => options.user ?? refusal(401, 'Sign in to continue'),
    'GET /api/categories': CATEGORIES,
    'GET /api/today': { today: TODAY },
    ...options.routes,
  });
  const store = createAppStore({ cart: loadCart() });
  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Location />
      </MemoryRouter>
    </Provider>,
  );
  await waitFor(() => expect(store.getState().session.status).toBe('ready'));
  return { ...view, store, api, user: userEvent.setup() };
}
