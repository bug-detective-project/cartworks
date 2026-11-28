import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_ROUTES, CART, MAYA, ORDER, quoteOf, refusal } from './test/mockApi.ts';
import type { MockRequest, MockRoute } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const placed = (): MockRoute => () => new Response(JSON.stringify(ORDER), { status: 201 });
const open = (routes: Record<string, MockRoute> = {}, options: Parameters<typeof renderApp>[1] = {}) =>
  renderApp('/checkout', { user: MAYA, cart: CART, couponCode: 'WELCOME10', routes: { ...ACCOUNT_ROUTES, 'POST /api/orders': placed(), ...routes }, ...options });
const summary = () => within(screen.getByRole('complementary', { name: 'Order summary' }));
const field = (name: string) => screen.getByRole('textbox', { name });

describe('the checkout', () => {
  it('opens with the name of the customer and the default address', async () => {
    await open();
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    expect(field('Full name')).toHaveValue('Maya Thompson');
    expect(field('Apt, suite')).toHaveValue('Apt 3B');
    expect(field('City')).toHaveValue('Asheville');
    expect(screen.getByRole('combobox', { name: 'State' })).toHaveValue('NC');
    expect(field('ZIP code')).toHaveValue('28806');
  });

  it('fills the form from another saved address', async () => {
    const { user } = await open();
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Saved address' }), 'Work · 45 Patton Ave');
    expect(field('Street address')).toHaveValue('45 Patton Ave');
    expect(field('Apt, suite')).toHaveValue('Suite 200');
    expect(field('ZIP code')).toHaveValue('28801');
  });

  it('empties the address when "A new address" is chosen, and the list always says what the fields hold', async () => {
    const { user } = await open();
    const saved = () => screen.getByRole('combobox', { name: 'Saved address' });
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    expect(saved()).toHaveDisplayValue('Home · 214 Haywood Rd');
    await user.selectOptions(saved(), 'A new address');
    expect(field('Street address')).toHaveValue('');
    expect(field('Apt, suite')).toHaveValue('');
    expect(field('City')).toHaveValue('');
    expect(field('ZIP code')).toHaveValue('');
    expect(field('Full name')).toHaveValue('Maya Thompson');
    // Typing over a saved address makes it a new one.
    await user.selectOptions(saved(), 'Work · 45 Patton Ave');
    await user.type(field('Street address'), ' B');
    expect(saved()).toHaveDisplayValue('A new address');
  });

  it('comes back to a saved address typed in this visit with the list on that address', async () => {
    sessionStorage.setItem('cartworks.checkout.v1', JSON.stringify({ userId: MAYA.id, name: 'Maya Thompson', street: '45 Patton Ave', unit: 'Suite 200', city: 'Asheville', state: 'NC', zip: '28801', paymentPlan: 'full' }));
    await open();
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Saved address' })).toHaveDisplayValue('Work · 45 Patton Ave'));
    expect(field('Street address')).toHaveValue('45 Patton Ave');
  });

  it('shows the four Pay in 4 payments of the quote, and Due today', async () => {
    const { user } = await open();
    await waitFor(() => expect(summary().getByText('Total').parentElement).toHaveTextContent('$183.93'));
    expect(summary().getByText('Tax').parentElement).toHaveTextContent('$12.03');
    expect(summary().queryByText('Due today')).toBeNull();
    await user.click(screen.getByRole('radio', { name: /Pay in 4/ }));
    const schedule = within(screen.getByRole('list', { name: 'Pay in 4 schedule' })).getAllByRole('listitem');
    expect(schedule.map((part) => part.textContent)).toEqual(['Today$45.99', 'Dec 11$45.98', 'Dec 25$45.98', 'Jan 8$45.98']);
    expect(summary().getByText('Due today').parentElement).toHaveTextContent('$45.99');
  });

  it('places the order, empties the cart and opens the order', async () => {
    const { user, api, store } = await open();
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    await user.click(screen.getByRole('radio', { name: /Pay in 4/ }));
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Order AF-10010' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/orders/10');
    expect(screen.getByText(/Your order is confirmed/)).toBeInTheDocument();
    expect(api.sent('POST /api/orders')[0]!.body).toEqual({
      items: [
        { productId: 1, quantity: 1, color: 'Persimmon' },
        { productId: 7, quantity: 2, color: 'Lagoon' },
        { productId: 20, quantity: 1, color: null },
      ],
      couponCode: 'WELCOME10',
      paymentPlan: 'pay_in_4',
      address: { name: 'Maya Thompson', street: '214 Haywood Rd', unit: 'Apt 3B', city: 'Asheville', state: 'NC', zip: '28806' },
      // The total on screen goes with the order: the server refuses to charge another one.
      expectedTotalCents: 18393,
    });
    expect(store.getState().cart).toEqual({ items: [], couponCode: null });
    expect(screen.getByRole('button', { name: 'Cart, 0 items' })).toBeInTheDocument();
  });

  it('checks the address before sending anything', async () => {
    const { user, api } = await open({ 'GET /api/me/addresses': [] });
    await user.clear(field('Full name'));
    await user.type(field('ZIP code'), '2880');
    await user.click(screen.getByRole('button', { name: 'Place order' }));
    expect(await screen.findByText('Enter a 5-digit ZIP code')).toBeInTheDocument();
    expect(screen.getByText('Enter the name of who receives the order')).toBeInTheDocument();
    expect(screen.getByText('Enter the street address')).toBeInTheDocument();
    expect(field('ZIP code')).toBeInvalid();
    expect(api.sent('POST /api/orders')).toHaveLength(0);
  });

  it('shows the ZIP error from the server on the ZIP field', async () => {
    const message = 'We don\'t deliver to ZIP code 99950 yet. Check the code or use another address.';
    const { user } = await open({ 'POST /api/orders': () => refusal(422, 'Check the highlighted fields', { zip: message }) });
    await waitFor(() => expect(field('ZIP code')).toHaveValue('28806'));
    await user.clear(field('ZIP code'));
    await user.type(field('ZIP code'), '99950');
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(field('ZIP code')).toHaveAccessibleDescription(message);
    expect(field('ZIP code')).toBeInvalid();
    expect(screen.getByTestId('location')).toHaveTextContent('/checkout');
  });

  it('tells which item ran out when the server answers 409, and keeps the form', async () => {
    const { user, store } = await open({ 'POST /api/orders': () => refusal(409, 'Some items are no longer available', { items: 'Only 1 left of Stoneware Cup & Saucer' }) });
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    await user.clear(field('Apt, suite'));
    await user.type(field('Apt, suite'), 'Apt 9');
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Only 1 left of Stoneware Cup & Saucer');
    expect(within(alert).getByRole('link', { name: 'Review your cart' })).toHaveAttribute('href', '/cart');
    expect(field('Apt, suite')).toHaveValue('Apt 9');
    expect(store.getState().cart.items).toHaveLength(3);
    expect(screen.getByTestId('location')).toHaveTextContent('/checkout');
  });

  it('shows the new total when the server says a price changed, and keeps the form', async () => {
    let dearer = false;
    const { user, api } = await open({
      'POST /api/cart/quote': (request: MockRequest) => {
        const body = request.body as { items: { productId: number; quantity: number }[]; couponCode: string | null };
        const quote = quoteOf(body.items, body.couponCode);
        return dearer ? { ...quote, totalCents: quote.totalCents + 1000 } : quote;
      },
      'POST /api/orders': () => {
        dearer = true;
        return refusal(409, 'A price changed since you opened this page. Check the new total and place the order again.');
      },
    });
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    await waitFor(() => expect(summary().getByText('Total').parentElement).toHaveTextContent('$183.93'));
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('A price changed since you opened this page.');
    await waitFor(() => expect(summary().getByText('Total').parentElement).toHaveTextContent('$193.93'));
    expect(field('Street address')).toHaveValue('214 Haywood Rd');
    expect(api.sent('POST /api/orders')).toHaveLength(1);
  });

  it('says why a coupon left the order when the server stops accepting it', async () => {
    const { store } = await open({
      'POST /api/cart/quote': (request: MockRequest) => {
        const body = request.body as { items: { productId: number; quantity: number }[]; couponCode: string | null };
        return body.couponCode ? refusal(422, 'Check the highlighted fields', { couponCode: 'You have already used this coupon.' }) : quoteOf(body.items, null);
      },
    });
    expect(await screen.findByText('WELCOME10 was removed from your order: You have already used this coupon.')).toBeInTheDocument();
    await waitFor(() => expect(summary().getByText('Total').parentElement).toHaveTextContent('$204.37'));
    expect(store.getState().cart.couponCode).toBeNull();
  });

  it('does not show what another account typed at this checkout', async () => {
    sessionStorage.setItem('cartworks.checkout.v1', JSON.stringify({ userId: 99, name: 'Someone Else', street: '1 Other St', unit: '', city: 'Raleigh', state: 'NC', zip: '27601', paymentPlan: 'full' }));
    await open();
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    expect(field('Full name')).toHaveValue('Maya Thompson');
    await waitFor(() => expect(JSON.parse(sessionStorage.getItem('cartworks.checkout.v1')!)).toMatchObject({ userId: MAYA.id, street: '214 Haywood Rd' }));
  });

  it('goes to sign in on a 401 and comes back with the cart and the address typed', async () => {
    let session = true;
    const { user, store } = await open({
      'GET /api/me': () => (session ? MAYA : refusal(401, 'Sign in to continue')),
      'POST /api/orders': (request: MockRequest) => (session ? new Response(JSON.stringify({ ...ORDER, shipTo: (request.body as { address: object }).address }), { status: 201 }) : refusal(401, 'Sign in to continue')),
      'POST /api/auth/signin': () => {
        session = true;
        return MAYA;
      },
    });
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    await user.clear(field('Street address'));
    await user.type(field('Street address'), '77 Charlotte St');
    session = false;
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText(/You will go straight back to checkout/)).toBeInTheDocument();
    expect(store.getState().cart.items).toEqual(CART);
    await user.type(screen.getByRole('textbox', { name: 'Email' }), MAYA.email);
    await user.type(screen.getByLabelText('Password'), 'cartworks-demo');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument();
    await waitFor(() => expect(field('Street address')).toHaveValue('77 Charlotte St'));
    expect(store.getState().cart.couponCode).toBe('WELCOME10');
  });

  it('sends an empty cart back to the shop instead of a form', async () => {
    await renderApp('/checkout', { user: MAYA, routes: ACCOUNT_ROUTES });
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Place order' })).toBeNull();
  });
});
