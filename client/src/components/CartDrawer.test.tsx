import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CART } from '../test/mockApi.ts';
import { renderApp } from '../test/renderApp.tsx';

describe('the cart drawer', () => {
  it('lists the items with the same count as the header', async () => {
    const { user } = await renderApp('/', { cart: CART });
    expect(screen.queryByRole('dialog', { name: 'Your cart' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Cart, 4 items' }));

    const drawer = screen.getByRole('dialog', { name: 'Your cart' });
    expect(within(drawer).getByRole('heading', { name: 'Your cart (4 items)' })).toBeInTheDocument();
    expect(within(drawer).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Enameled Dutch Oven, 5.5 qtPersimmon · Qty 1$129.00',
      'Stoneware Cup & SaucerLagoon · Qty 2$44.00',
      'Beeswax Taper Candles, pairQty 1$18.00',
    ]);
    expect(within(drawer).getByText('Subtotal').parentElement).toHaveTextContent('$191.00');
    expect(within(drawer).getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout');
    expect(within(drawer).getByRole('link', { name: 'View cart' })).toHaveAttribute('href', '/cart');
  });

  it('moves the focus into the drawer, closes with Escape and gives the focus back to the cart button', async () => {
    const { user } = await renderApp('/', { cart: CART });
    const button = screen.getByRole('button', { name: 'Cart, 4 items' });
    await user.click(button);
    expect(screen.getByRole('button', { name: 'Close cart' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Your cart' })).toBeNull();
    expect(button).toHaveFocus();
  });

  it('closes with its button, and when a link of it is followed', async () => {
    const { user } = await renderApp('/', { cart: CART });
    await user.click(screen.getByRole('button', { name: 'Cart, 4 items' }));
    await user.click(screen.getByRole('button', { name: 'Close cart' }));
    expect(screen.queryByRole('dialog', { name: 'Your cart' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Cart, 4 items' }));
    await user.click(screen.getByRole('link', { name: 'View cart' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/cart');
    expect(screen.queryByRole('dialog', { name: 'Your cart' })).toBeNull();
  });

  it('says the cart is empty, with a way back to the shop', async () => {
    const { user } = await renderApp('/cart');
    await user.click(screen.getByRole('button', { name: 'Cart, 0 items' }));
    const drawer = screen.getByRole('dialog', { name: 'Your cart' });
    expect(within(drawer).getByText('Your cart is empty')).toBeInTheDocument();
    expect(within(drawer).queryByRole('link', { name: 'Checkout' })).toBeNull();
    expect(within(drawer).getByRole('link', { name: 'Continue shopping' })).toHaveAttribute('href', '/');
  });
});
