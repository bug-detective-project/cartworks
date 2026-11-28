import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_ROUTES, CART, MAYA, refusal } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

/** A server where Maya is a guest until she signs in. */
function server() {
  let signedIn = false;
  return {
    ...ACCOUNT_ROUTES,
    'GET /api/me': () => (signedIn ? MAYA : refusal(401, 'Sign in to continue')),
    'POST /api/auth/signin': () => {
      signedIn = true;
      return MAYA;
    },
  };
}

async function signIn(user: Awaited<ReturnType<typeof renderApp>>['user']) {
  await user.type(await screen.findByRole('textbox', { name: 'Email' }), MAYA.email);
  await user.type(screen.getByLabelText('Password'), 'cartworks-demo');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('where a visitor lands after signing in', () => {
  it('goes back to the checkout the guest was sent away from, with the cart as it was', async () => {
    const { user, store } = await renderApp('/checkout', { cart: CART, routes: server() });
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/signin'));
    await signIn(user);

    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/checkout');
    expect(store.getState().cart.items).toEqual(CART);
  });

  it('goes back to the order the guest opened from a link', async () => {
    const { user } = await renderApp('/orders/10', { routes: server() });
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/signin'));
    await signIn(user);

    expect(await screen.findByRole('heading', { level: 1, name: 'Order AF-10010' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/orders/10');
  });

  it('comes back to the checkout with what was typed when the session ended in the middle of it', async () => {
    let session = true;
    const { user, store } = await renderApp('/checkout', {
      user: MAYA,
      cart: CART,
      routes: {
        ...ACCOUNT_ROUTES,
        'GET /api/me': () => (session ? MAYA : refusal(401, 'Sign in to continue')),
        'POST /api/orders': () => refusal(401, 'Sign in to continue'),
        'POST /api/auth/signin': () => {
          session = true;
          return MAYA;
        },
      },
    });
    const street = () => screen.getByRole('textbox', { name: 'Street address' });
    await waitFor(() => expect(street()).toHaveValue('214 Haywood Rd'));
    await user.clear(street());
    await user.type(street(), '77 Charlotte St');
    session = false;
    await user.click(screen.getByRole('button', { name: 'Place order' }));
    await signIn(user);

    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument();
    await waitFor(() => expect(street()).toHaveValue('77 Charlotte St'));
    expect(store.getState().cart.items).toEqual(CART);
  });

  it('opens the shop when the visitor came to sign in on their own', async () => {
    const { user } = await renderApp('/signin', { routes: server() });
    await signIn(user);
    expect(await screen.findByRole('link', { name: 'Your account, Maya' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/));
  });
});
