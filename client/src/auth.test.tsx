import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CART, DANIEL, MAYA, PRIYA } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

describe('who gets where', () => {
  it('sends a guest from /checkout to /signin', async () => {
    await renderApp('/checkout', { cart: CART });
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/signin');
  });

  it.each(['/orders', '/orders/7', '/account', '/admin'])('sends a guest from %s to /signin', async (path) => {
    await renderApp(path);
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/signin'));
  });

  it('lets a signed-in customer into /checkout', async () => {
    await renderApp('/checkout', { user: MAYA, cart: CART });
    expect(screen.getByTestId('location')).toHaveTextContent('/checkout');
    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument();
  });

  it('shows Not found to a customer on /admin', async () => {
    await renderApp('/admin', { user: MAYA });
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Store admin' })).toBeNull();
  });

  it.each([PRIYA, DANIEL])('lets the team into /admin: $role', async (member) => {
    await renderApp('/admin', { user: member });
    expect(await screen.findByRole('heading', { level: 1, name: 'Store admin' })).toBeInTheDocument();
  });

  it('shows Not found for an address the shop does not have', async () => {
    await renderApp('/nothing/here');
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });

  it('keeps the cart when the session loads, for a guest and for a customer', async () => {
    const guest = await renderApp('/', { cart: CART });
    expect(screen.getByRole('button', { name: 'Cart, 4 items' })).toBeInTheDocument();
    guest.unmount();
    await renderApp('/', { cart: CART, user: MAYA });
    expect(screen.getByRole('button', { name: 'Cart, 4 items' })).toBeInTheDocument();
  });
});
