import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_ROUTES, CART, MAYA, ORDER, refusal } from './test/mockApi.ts';
import type { MockRoute } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const NOT_DELIVERED = 'We do not deliver to this ZIP code yet';
const open = (routes: Record<string, MockRoute>) => renderApp('/checkout', { user: MAYA, cart: CART, routes: { ...ACCOUNT_ROUTES, ...routes } });
const field = (name: string) => screen.getByRole('textbox', { name });

describe('what the server refuses at the checkout', () => {
  it('shows the server\'s ZIP error on the ZIP field', async () => {
    const { user, store } = await open({ 'POST /api/orders': () => refusal(422, 'Check the highlighted fields', { zip: NOT_DELIVERED }) });
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    await user.clear(field('ZIP code'));
    await user.type(field('ZIP code'), '99501');
    await user.click(screen.getByRole('button', { name: 'Place order' }));

    expect(await screen.findByText(NOT_DELIVERED)).toBeInTheDocument();
    expect(field('ZIP code')).toHaveAccessibleDescription(NOT_DELIVERED);
    expect(field('ZIP code')).toBeInvalid();
    // Nothing else changed: the customer corrects the ZIP and tries again.
    expect(field('ZIP code')).toHaveValue('99501');
    expect(store.getState().cart.items).toEqual(CART);
    expect(screen.getByTestId('location')).toHaveTextContent('/checkout');
  });

  it('sends the address with the names of the contract', async () => {
    const { user, api } = await open({ 'POST /api/orders': () => new Response(JSON.stringify(ORDER), { status: 201 }) });
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    await user.click(screen.getByRole('button', { name: 'Place order' }));
    await waitFor(() => expect(api.sent('POST /api/orders')).toHaveLength(1));
    expect((api.sent('POST /api/orders')[0]!.body as { address: object }).address).toEqual({ name: 'Maya Thompson', street: '214 Haywood Rd', unit: 'Apt 3B', city: 'Asheville', state: 'NC', zip: '28806' });
  });

  it('shows on its field every other address field the server refuses', async () => {
    const { user } = await open({ 'POST /api/orders': () => refusal(422, 'Check the highlighted fields', { street: 'Enter the street address', city: 'Enter the city' }) });
    await waitFor(() => expect(field('Street address')).toHaveValue('214 Haywood Rd'));
    await user.click(screen.getByRole('button', { name: 'Place order' }));
    await waitFor(() => expect(field('Street address')).toHaveAccessibleDescription('Enter the street address'));
    expect(field('City')).toHaveAccessibleDescription('Enter the city');
  });
});
