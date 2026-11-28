import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SHOP_ROUTES, listProducts } from './test/mockApi.ts';
import type { MockRequest } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const open = (path = '/') => renderApp(path, { routes: SHOP_ROUTES });
const names = () => screen.getAllByRole('article').map((card) => within(card).getByRole('heading').textContent);
const filters = () => within(screen.getByRole('complementary', { name: 'Filters' }));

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

  it('filters by department from the list on the left, in the address', async () => {
    const { user } = await open();
    await screen.findByText('6 products');
    await user.click(filters().getByRole('link', { name: 'Tableware' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/?category=tableware');
    expect(await screen.findByText('2 products')).toBeInTheDocument();
    expect(names()).toEqual(['Stoneware Cup & Saucer', 'Acacia Salad Bowl Set']);
    expect(filters().getByRole('link', { name: 'Tableware' })).toHaveAttribute('aria-current', 'true');
    await user.click(filters().getByRole('link', { name: 'All departments' }));
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
    expect(await screen.findByText('6 products')).toBeInTheDocument();
  });

  it('filters by a price range of the list, keeping the department', async () => {
    const { user } = await open('/?category=cookware');
    await screen.findByText('2 products');
    await user.click(filters().getByRole('link', { name: '$25 to $50' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/?category=cookware&minPriceCents=2500&maxPriceCents=5000');
    expect(await screen.findByText('1 product')).toBeInTheDocument();
    expect(names()).toEqual(['Cast Iron Skillet, 10 in']);
    expect(filters().getByRole('link', { name: '$25 to $50' })).toHaveAttribute('aria-current', 'true');
    await user.click(filters().getByRole('link', { name: 'Any price' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/?category=cookware');
  });

  it('filters by a price typed in dollars, and shows it in the fields after a reload', async () => {
    const { user } = await open();
    await screen.findByText('6 products');
    await user.type(filters().getByRole('textbox', { name: 'Lowest price' }), '50');
    await user.type(filters().getByRole('textbox', { name: 'Highest price' }), '100');
    await user.click(filters().getByRole('button', { name: 'Go' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/?minPriceCents=5000&maxPriceCents=10000');
    expect(await screen.findByText('1 product')).toBeInTheDocument();
    expect(names()).toEqual(['Acacia Salad Bowl Set']);
    expect(filters().getByRole('link', { name: '$50 to $100' })).toHaveAttribute('aria-current', 'true');
  });

  it('opens with the price of the address in the fields, also when it is not a range of the list', async () => {
    await open('/?minPriceCents=2000&maxPriceCents=4000');
    expect(await screen.findByText('2 products')).toBeInTheDocument();
    expect(filters().getByRole('textbox', { name: 'Lowest price' })).toHaveValue('20');
    expect(filters().getByRole('textbox', { name: 'Highest price' })).toHaveValue('40');
    expect(within(screen.getByRole('list', { name: 'Filters in use' })).getByText('$20 to $40')).toBeInTheDocument();
  });

  it('refuses a price range that is not one, and changes nothing', async () => {
    const { user } = await open();
    await screen.findByText('6 products');
    await user.type(filters().getByRole('textbox', { name: 'Lowest price' }), '100');
    await user.type(filters().getByRole('textbox', { name: 'Highest price' }), '50');
    await user.click(filters().getByRole('button', { name: 'Go' }));
    expect(filters().getByText('Enter a range like 25 to 100')).toBeInTheDocument();
    await user.clear(filters().getByRole('textbox', { name: 'Lowest price' }));
    await user.type(filters().getByRole('textbox', { name: 'Lowest price' }), 'cheap');
    await user.click(filters().getByRole('button', { name: 'Go' }));
    expect(filters().getByText('Enter a range like 25 to 100')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
  });

  it('filters by rating: that many stars and up, leaving out what nobody reviewed', async () => {
    const { user } = await open();
    await screen.findByText('6 products');
    await user.click(filters().getByRole('link', { name: '4 stars & up' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/?minRating=4');
    expect(await screen.findByText('4 products')).toBeInTheDocument();
    expect(names()).not.toContain('Beeswax Taper Candles, pair');
    expect(names()).not.toContain('Acacia Salad Bowl Set');
    expect(filters().getByRole('link', { name: '4 stars & up' })).toHaveAttribute('aria-current', 'true');
    await user.click(filters().getByRole('link', { name: '3 stars & up' }));
    expect(await screen.findByText('5 products')).toBeInTheDocument();
  });

  it('lists the filters in use above the products; each one comes off alone, or all at once', async () => {
    const { user } = await open('/?q=cast&category=cookware&minRating=4&maxPriceCents=5000&sort=price_asc');
    expect(await screen.findByText('1 product')).toBeInTheDocument();
    const used = () => within(screen.getByRole('list', { name: 'Filters in use' }));
    expect(used().getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Cookware', 'Under $50', '4 stars & up']);
    await user.click(used().getByRole('link', { name: 'Remove filter: Under $50' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/?q=cast&category=cookware&minRating=4&sort=price_asc');
    // What was searched and the order stay: they are not filters of the list.
    await user.click(screen.getAllByRole('link', { name: 'Clear all filters' })[0]!);
    expect(screen.getByTestId('location')).toHaveTextContent('/?q=cast&sort=price_asc');
    expect(screen.queryByRole('list', { name: 'Filters in use' })).toBeNull();
  });

  it('shows the hero only on the whole shop: a filtered list has a plain title', async () => {
    await open('/?minRating=4');
    expect(await screen.findByRole('heading', { level: 1, name: 'All products' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Shop the Dutch oven/ })).toBeNull();
  });

  it('on a narrow screen the filters open and close with a button that says how many are in use', async () => {
    const { user } = await open('/?minRating=4&category=cookware');
    const toggle = await screen.findByRole('button', { name: 'Filters (2)' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('says when no product passes the filters, with a way to clear them', async () => {
    const { user } = await open('/?minPriceCents=90000');
    expect(await screen.findByText('No products match these filters.')).toBeInTheDocument();
    await user.click(within(screen.getByRole('main')).getAllByRole('link', { name: 'Clear all filters' }).at(-1)!);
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
