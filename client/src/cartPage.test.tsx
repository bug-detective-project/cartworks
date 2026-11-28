import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CART, MAYA, SHOP_ROUTES, quoteOf } from './test/mockApi.ts';
import type { MockRequest } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const open = (options: Parameters<typeof renderApp>[1] = {}) => renderApp('/cart', { cart: CART, routes: SHOP_ROUTES, ...options });
const summary = () => within(screen.getByRole('complementary', { name: 'Order summary' }));
const amountOf = (label: string) => summary().getByText(label).parentElement!;

describe('the cart page', () => {
  it('shows the lines and the totals of the server', async () => {
    await open();
    expect(screen.getByRole('heading', { level: 1, name: 'Your cart' })).toBeInTheDocument();
    expect(screen.getByText('4 items')).toBeInTheDocument();
    const lines = screen.getAllByRole('listitem').filter((item) => item.hasAttribute('data-line'));
    expect(lines.map((line) => within(line).getByRole('heading').textContent)).toEqual(['Enameled Dutch Oven, 5.5 qt', 'Stoneware Cup & Saucer', 'Beeswax Taper Candles, pair']);
    expect(lines[1]).toHaveTextContent('Lagoon · $22.00 each');
    expect(lines[1]).toHaveTextContent('$44.00');
    await waitFor(() => expect(amountOf('Subtotal (4 items)')).toHaveTextContent('$191.00'));
    expect(amountOf('Shipping')).toHaveTextContent('Free');
    expect(amountOf('Estimated tax')).toHaveTextContent('$13.37');
    expect(amountOf('Total')).toHaveTextContent('$204.37');
    expect(screen.getByText('Your order ships free. Orders over $75 always do.')).toBeInTheDocument();
  });

  it('follows a price the shop changed: the line shows the price of today and a notice says what changed', async () => {
    const { store } = await open({
      routes: {
        ...SHOP_ROUTES,
        'POST /api/cart/quote': (request: MockRequest) => {
          const quote = quoteOf((request.body as { items: { productId: number; quantity: number }[] }).items);
          const lines = quote.lines.map((line) => (line.productId === 1 ? { ...line, unitPriceCents: 13900, lineTotalCents: 13900 * line.quantity } : line));
          return { ...quote, lines, subtotalCents: quote.subtotalCents + 1000 };
        },
      },
    });
    expect(await screen.findByText('The price of Enameled Dutch Oven, 5.5 qt changed from $129.00 to $139.00.')).toBeInTheDocument();
    const [oven] = screen.getAllByRole('listitem').filter((item) => item.hasAttribute('data-line'));
    expect(oven).toHaveTextContent('Persimmon · $139.00 each');
    expect(store.getState().cart.items[0]).toMatchObject({ productId: 1, unitPriceCents: 13900, quantity: 1 });
    await waitFor(() => expect(amountOf('Subtotal (4 items)')).toHaveTextContent('$201.00'));
  });

  it('names the product that is no longer for sale, marks its line and holds the checkout', async () => {
    await open({
      routes: {
        ...SHOP_ROUTES,
        'POST /api/cart/quote': () => new Response(JSON.stringify({ error: 'Check the highlighted fields', fields: { 'items': 'A product in your cart is no longer for sale', 'items.1': 'No longer for sale' } }), { status: 422 }),
      },
    });
    expect(await summary().findByRole('alert')).toHaveTextContent('Stoneware Cup & Saucer is no longer for sale. Remove it to continue.');
    const lines = screen.getAllByRole('listitem').filter((item) => item.hasAttribute('data-line'));
    expect(lines[1]).toHaveTextContent('No longer for sale');
    expect(lines[0]).not.toHaveTextContent('No longer for sale');
    expect(summary().queryByRole('link', { name: 'Checkout' })).toBeNull();
    expect(summary().getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  it('says when the cart asks for more than there is, and holds the checkout until it fits', async () => {
    const { user } = await open({
      routes: {
        ...SHOP_ROUTES,
        'POST /api/cart/quote': (request: MockRequest) => {
          const quote = quoteOf((request.body as { items: { productId: number; quantity: number }[] }).items);
          return { ...quote, lines: quote.lines.map((line) => (line.productId === 7 ? { ...line, stock: 1 } : line.productId === 20 ? { ...line, stock: 0 } : line)) };
        },
      },
    });
    const lines = () => screen.getAllByRole('listitem').filter((item) => item.hasAttribute('data-line'));
    await waitFor(() => expect(lines()[1]).toHaveTextContent('Only 1 left: lower the quantity'));
    expect(lines()[2]).toHaveTextContent('Sold out: remove it to continue');
    expect(summary().getByRole('button', { name: 'Checkout' })).toBeDisabled();

    await user.click(within(screen.getByRole('group', { name: 'Quantity of Stoneware Cup & Saucer' })).getByRole('button', { name: 'Decrease quantity' }));
    await user.click(within(lines()[2]!).getByRole('button', { name: 'Remove' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove item' }));
    expect(await summary().findByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout');
  });

  it('changes a quantity and updates the total and the header count', async () => {
    const { user } = await open();
    await waitFor(() => expect(amountOf('Total')).toHaveTextContent('$204.37'));
    const cups = within(screen.getByRole('group', { name: 'Quantity of Stoneware Cup & Saucer' }));
    await user.click(cups.getByRole('button', { name: 'Decrease quantity' }));
    expect(screen.getByRole('button', { name: 'Cart, 3 items' })).toBeInTheDocument();
    expect(screen.getByText('3 items')).toBeInTheDocument();
    await waitFor(() => expect(amountOf('Subtotal (3 items)')).toHaveTextContent('$169.00'));
    expect(cups.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled();
  });

  it('asks before removing an item, and Keep it changes nothing', async () => {
    const { user, store } = await open();
    await user.click(within(screen.getAllByRole('listitem').filter((item) => item.hasAttribute('data-line'))[2]!).getByRole('button', { name: 'Remove' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Remove this item?' });
    expect(dialog).toHaveTextContent('Beeswax Taper Candles, pair');
    expect(within(dialog).getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(store.getState().cart.items).toHaveLength(3);
  });

  it('removes the item after the confirmation', async () => {
    const { user, store } = await open();
    await user.click(within(screen.getAllByRole('listitem').filter((item) => item.hasAttribute('data-line'))[2]!).getByRole('button', { name: 'Remove' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove item' }));
    expect(store.getState().cart.items.map((item) => item.productId)).toEqual([1, 7]);
    expect(screen.getByRole('button', { name: 'Cart, 3 items' })).toBeInTheDocument();
  });

  it('applies WELCOME10 and shows the discount', async () => {
    const { user, store } = await open();
    await user.type(summary().getByRole('textbox', { name: 'Coupon code' }), 'welcome10');
    await user.click(summary().getByRole('button', { name: 'Apply' }));
    expect(await summary().findByText('WELCOME10 · 10% off')).toBeInTheDocument();
    expect(store.getState().cart.couponCode).toBe('WELCOME10');
    await waitFor(() => expect(amountOf('Discount (WELCOME10)')).toHaveTextContent('−$19.10'));
    expect(amountOf('Estimated tax')).toHaveTextContent('$12.03');
    expect(amountOf('Total')).toHaveTextContent('$183.93');
    // The amount is in bold, inside the sentence.
    expect(summary().getByText(/4 payments from/).parentElement).toHaveTextContent('or 4 payments from $45.98 with Pay in 4');

    await user.click(summary().getByRole('button', { name: 'Remove coupon' }));
    await waitFor(() => expect(amountOf('Total')).toHaveTextContent('$204.37'));
    expect(summary().queryByText('Discount (WELCOME10)')).toBeNull();
  });

  it('shows the coupon error under the field', async () => {
    const { user, store } = await open();
    const field = summary().getByRole('textbox', { name: 'Coupon code' });
    await user.type(field, 'NOPE{Enter}');
    expect(await summary().findByText('This coupon does not exist.')).toBeInTheDocument();
    // The refusal comes after an answer of the server: it is announced, not only shown.
    expect(summary().getByRole('alert')).toHaveTextContent('This coupon does not exist.');
    expect(field).toHaveAccessibleDescription('This coupon does not exist.');
    expect(field).toBeInvalid();
    expect(store.getState().cart.couponCode).toBeNull();
  });

  it('charges shipping below $75 and says how much is missing for free shipping', async () => {
    await open({ cart: [CART[1]!] });
    await waitFor(() => expect(amountOf('Shipping')).toHaveTextContent('$6.95'));
    expect(screen.getByText('Add $31.00 more for free shipping.')).toBeInTheDocument();
  });

  it('sends a guest to sign in from Checkout, and a customer straight to the checkout', async () => {
    const guest = await open();
    await guest.user.click(screen.getByRole('link', { name: 'Checkout' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/signin');
    guest.unmount();
    const customer = await open({ user: MAYA });
    await customer.user.click(screen.getByRole('link', { name: 'Checkout' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/checkout');
  });

  it('says the cart is empty, with no summary', async () => {
    await renderApp('/cart', { routes: SHOP_ROUTES });
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continue shopping' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('complementary', { name: 'Order summary' })).toBeNull();
  });

  it('keeps showing the cart when the totals cannot be loaded', async () => {
    await open({ routes: { ...SHOP_ROUTES, 'POST /api/cart/quote': () => new Response('{}', { status: 500 }) } });
    expect(await screen.findByText('The totals could not be loaded.')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').filter((item) => item.hasAttribute('data-line'))).toHaveLength(3);
  });
});
