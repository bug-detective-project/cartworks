import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CART, SHOP_ROUTES } from '../test/mockApi.ts';
import { renderApp } from '../test/renderApp.tsx';

/** The sample cart: one Dutch oven, two cups and one pair of candles. Three products, four things. */
const UNITS = CART.reduce((sum, item) => sum + item.quantity, 0);

describe('the cart count of the header', () => {
  it('counts every unit, not every product: two cups and two other things are 4', async () => {
    await renderApp('/', { cart: CART, routes: SHOP_ROUTES });
    expect(UNITS).toBe(4);
    expect(screen.getByRole('button', { name: 'Cart, 4 items' })).toHaveTextContent('4');
  });

  it('says the same number as the cart page', async () => {
    await renderApp('/cart', { cart: CART, routes: SHOP_ROUTES });
    expect(screen.getByText('4 items')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByRole('button', { name: /^Cart, / })).toHaveAccessibleName('Cart, 4 items');
  });

  it('follows a quantity that grows on a line already in the cart', async () => {
    const { user } = await renderApp('/', { routes: SHOP_ROUTES });
    await screen.findByText('6 products');
    await user.click(screen.getByRole('button', { name: 'Add Stoneware Cup & Saucer to cart' }));
    await user.click(screen.getByRole('button', { name: 'Add Stoneware Cup & Saucer to cart' }));
    expect(screen.getByRole('button', { name: 'Cart, 2 items' })).toBeInTheDocument();
  });
});
