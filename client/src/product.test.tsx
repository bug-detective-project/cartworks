import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Review } from './api/types.ts';
import { DUTCH_OVEN, MAYA, REVIEWS, SHOP_ROUTES } from './test/mockApi.ts';
import type { MockRequest } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const PAGE = '/products/enameled-dutch-oven-5-5-qt';

describe('the product page', () => {
  it('shows the product, its price and the Pay in 4 line: 4 payments of $32.25 for $129.00', async () => {
    await renderApp(PAGE, { routes: SHOP_ROUTES });
    expect(await screen.findByRole('heading', { level: 1, name: 'Enameled Dutch Oven, 5.5 qt' })).toBeInTheDocument();
    expect(screen.getByText('$129.00')).toBeInTheDocument();
    expect(screen.getByText(/4 interest-free payments of \$32\.25/)).toBeInTheDocument();
    expect(screen.getByText('In stock')).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByRole('link', { name: 'Cookware' })).toHaveAttribute('href', '/?category=cookware');
  });

  it('shows the gallery and switches the photo', async () => {
    const { user } = await renderApp(PAGE, { routes: SHOP_ROUTES });
    const main = await screen.findByRole('img', { name: 'Enameled Dutch Oven, 5.5 qt, photo 1 of 3' });
    expect(main).toHaveAttribute('src', '/images/enameled-dutch-oven-5-5-qt-1.jpg');
    const photos = within(screen.getByRole('group', { name: 'Photos' })).getAllByRole('button');
    expect(photos.map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    await user.click(screen.getByRole('button', { name: 'Photo 3' }));
    expect(screen.getByRole('img', { name: 'Enameled Dutch Oven, 5.5 qt, photo 3 of 3' })).toHaveAttribute('src', '/images/enameled-dutch-oven-5-5-qt-3.jpg');
    expect(screen.getByRole('button', { name: 'Photo 3' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('adds the chosen color and quantity to the cart', async () => {
    const { user, store } = await renderApp(PAGE, { routes: SHOP_ROUTES });
    await screen.findByRole('heading', { level: 1 });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Color' }), 'Juniper');
    await user.click(screen.getByRole('button', { name: 'Increase quantity' }));
    await user.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(store.getState().cart.items).toEqual([
      { productId: 1, slug: 'enameled-dutch-oven-5-5-qt', name: 'Enameled Dutch Oven, 5.5 qt', image: DUTCH_OVEN.images[0], color: 'Juniper', unitPriceCents: 12900, quantity: 2 },
    ]);
    expect(screen.getByRole('button', { name: 'Cart, 2 items' })).toBeInTheDocument();
    // The quantity is a live region too (an <output>), so the confirmation is found by its words.
    expect(screen.getByText(/Added to your cart/).closest('[role="status"]')).not.toBeNull();
  });

  it('cannot add more than there is, and nothing of a sold out product', async () => {
    const view = await renderApp(PAGE, { routes: { ...SHOP_ROUTES, [`GET /api${PAGE}`]: { ...DUTCH_OVEN, stock: 2 } } });
    await screen.findByText('Only 2 left');
    await view.user.click(screen.getByRole('button', { name: 'Increase quantity' }));
    expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeDisabled();
    view.unmount();
    await renderApp(PAGE, { routes: { ...SHOP_ROUTES, [`GET /api${PAGE}`]: { ...DUTCH_OVEN, stock: 0 } } });
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled();
  });

  it('lists the reviews, with the bold of the customer and nothing else of their markup', async () => {
    const evil: Review = { ...REVIEWS[1]!, id: 9, title: 'Hmm', body: 'Nice <img src=x onerror=alert(1)> pot' };
    const { container } = await renderApp(PAGE, { routes: { ...SHOP_ROUTES, [`GET /api${PAGE}/reviews`]: [REVIEWS[0], evil] } });
    const reviews = await screen.findAllByRole('article');
    expect(reviews).toHaveLength(2);
    expect(reviews[0]).toHaveTextContent('Hannah L.');
    expect(reviews[0]).toHaveTextContent('Verified buyer');
    expect(reviews[0]).toHaveTextContent('November 18, 2026');
    expect(within(reviews[0]!).getByText('heavy').tagName).toBe('B');
    expect(reviews[1]).toHaveTextContent('Nice <img src=x onerror=alert(1)> pot');
    expect(container.querySelector('article img')).toBeNull();
    expect(reviews[1]).not.toHaveTextContent('Verified buyer');
  });

  it('asks to sign in before posting a review, and remembers where to come back', async () => {
    const { user } = await renderApp(PAGE, { routes: SHOP_ROUTES });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Post review' })).toBeNull();
    await user.click(screen.getByRole('link', { name: 'Sign in to write a review' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/signin');
  });

  it('posts a review and shows it without reloading', async () => {
    const posted: Review = { id: 10, author: 'Maya T.', rating: 4, title: 'Sunday roast', body: 'Browned and roasted in the same pot.', verifiedBuyer: false, postedOn: '2026-11-27' };
    const list = [...REVIEWS];
    const { user, api } = await renderApp(PAGE, {
      user: MAYA,
      routes: {
        ...SHOP_ROUTES,
        [`GET /api${PAGE}/reviews`]: () => list,
        [`POST /api${PAGE}/reviews`]: (request: MockRequest) => {
          list.unshift(posted);
          return new Response(JSON.stringify({ ...posted, ...(request.body as object) }), { status: 201 });
        },
      },
    });
    await screen.findAllByRole('article');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Rating' }), '4 stars');
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'Sunday roast');
    await user.type(screen.getByRole('textbox', { name: 'Your review' }), 'Browned and roasted in the same pot.');
    await user.click(screen.getByRole('button', { name: 'Post review' }));

    expect(await screen.findByRole('heading', { name: 'Sunday roast' })).toBeInTheDocument();
    expect(api.sent(`POST /api${PAGE}/reviews`)[0]!.body).toEqual({ rating: 4, title: 'Sunday roast', body: 'Browned and roasted in the same pot.' });
    expect(screen.getAllByRole('article')).toHaveLength(4);
    // The stars at the top count the new review too: the product is read again.
    await waitFor(() => expect(api.sent(`GET /api${PAGE}`)).toHaveLength(2));
    expect(screen.getByRole('textbox', { name: 'Your review' })).toHaveValue('');
  });

  it('shows Not found for a product the shop does not have', async () => {
    await renderApp('/products/flying-carpet', { routes: SHOP_ROUTES });
    expect(await screen.findByRole('heading', { level: 1, name: 'Product not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the shop' })).toHaveAttribute('href', '/');
  });
});
