import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SHOP_ROUTES, listProducts } from './test/mockApi.ts';
import type { MockRequest } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const open = (path = '/') => renderApp(path, { routes: SHOP_ROUTES });
const names = () => screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent);

describe('the shop window', () => {
  it('lists the products with price, rating and badge', async () => {
    await open();
    expect(await screen.findByText('6 products')).toBeInTheDocument();
    const [oven, , , bowl, press, candles] = screen.getAllByRole('article');
    expect(within(oven!).getByRole('link', { name: 'Enameled Dutch Oven, 5.5 qt' })).toHaveAttribute('href', '/products/enameled-dutch-oven-5-5-qt');
    expect(oven).toHaveTextContent('Best seller');
    expect(oven).toHaveTextContent('$129.00');
    expect(within(oven!).getByRole('img', { name: '4.7 out of 5 stars' })).toBeInTheDocument();
    expect(oven).toHaveTextContent('4.7 (3)');
    expect(bowl).toHaveTextContent('Sale');
    expect(bowl).toHaveTextContent('$72.00');
    expect(within(bowl!).getByText('$85.00').tagName).toBe('S');
    expect(press).toHaveTextContent('Only 3 left');
    expect(candles).toHaveTextContent('Sold out');
    expect(candles).toHaveTextContent('No reviews yet');
  });

  it('filters by category, in the address', async () => {
    const { user } = await open();
    await screen.findByText('6 products');
    await user.click(screen.getByRole('button', { name: 'Tableware' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/?category=tableware');
    expect(await screen.findByText('2 products')).toBeInTheDocument();
    expect(names()).toEqual(['Stoneware Cup & Saucer', 'Acacia Salad Bowl Set']);
    expect(screen.getByRole('button', { name: 'Tableware' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/');
    expect(await screen.findByText('6 products')).toBeInTheDocument();
  });

  it('opens on the category and the search of the address', async () => {
    await open('/?category=cookware&q=skillet');
    expect(await screen.findByText('1 product')).toBeInTheDocument();
    expect(names()).toEqual(['Cast Iron Skillet, 10 in']);
    expect(screen.getByRole('heading', { level: 1, name: 'Results for “skillet”' })).toBeInTheDocument();
  });

  it('sorts by price, keeping the category', async () => {
    const { user } = await open('/?category=cookware');
    await screen.findByText('2 products');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'Price: low to high');
    expect(screen.getByTestId('location')).toHaveTextContent('/?category=cookware&sort=price_asc');
    await screen.findByText('2 products');
    expect(names()).toEqual(['Cast Iron Skillet, 10 in', 'Enameled Dutch Oven, 5.5 qt']);
  });

  it('adds a product to the cart from its card, in its first color', async () => {
    const { user, store } = await open();
    await screen.findByText('6 products');
    await user.click(screen.getByRole('button', { name: 'Add Stoneware Cup & Saucer to cart' }));
    await user.click(screen.getByRole('button', { name: 'Add Stoneware Cup & Saucer to cart' }));
    expect(store.getState().cart.items).toEqual([
      { productId: 7, slug: 'stoneware-cup-and-saucer', name: 'Stoneware Cup & Saucer', image: '/images/stoneware-cup-and-saucer-1.jpg', color: 'Lagoon', unitPriceCents: 2200, quantity: 2 },
    ]);
    expect(screen.getByRole('button', { name: 'Cart, 2 items' })).toBeInTheDocument();
  });

  it('shows a sold out product without the add button', async () => {
    await open();
    await screen.findByText('6 products');
    expect(screen.queryByRole('button', { name: 'Add Beeswax Taper Candles, pair to cart' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add French Press, 34 oz to cart' })).toBeInTheDocument();
  });

  it('says when nothing matches, with a way back to everything', async () => {
    const { user } = await open('/?q=unicorn');
    expect(await screen.findByText('No products match your search.')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'See all products' }));
    expect(await screen.findByText('6 products')).toBeInTheDocument();
  });

  it('says when the shop cannot be loaded, and tries again', async () => {
    let fail = true;
    const { user } = await renderApp('/', {
      routes: { ...SHOP_ROUTES, 'GET /api/products': (request: MockRequest) => (fail ? new Response('{}', { status: 500 }) : listProducts(request)) },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('The products could not be loaded.');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('6 products')).toBeInTheDocument();
  });
});
