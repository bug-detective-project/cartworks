import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Address } from './api/types.ts';
import { ACCOUNT_ROUTES, ADDRESSES, MAYA, refusal } from './test/mockApi.ts';
import type { MockRequest } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const open = (path: string, routes = {}) => renderApp(path, { user: MAYA, routes: { ...ACCOUNT_ROUTES, ...routes } });

describe('my orders', () => {
  it('lists the orders, newest first, with what each one is', async () => {
    await open('/orders');
    expect(await screen.findByText('3 orders')).toBeInTheDocument();
    const orders = within(screen.getByRole('list', { name: 'Orders' })).getAllByRole('listitem');
    expect(orders.map((order) => within(order).getByRole('link').getAttribute('href'))).toEqual(['/orders/10', '/orders/11', '/orders/1']);
    expect(orders[0]).toHaveTextContent('AF-10010');
    expect(orders[0]).toHaveTextContent('Processing');
    expect(orders[0]).toHaveTextContent('November 27, 2026');
    expect(orders[0]).toHaveTextContent('$183.93');
    expect(orders[0]).toHaveTextContent('4 items · Pay in 4');
    expect(orders[2]).toHaveTextContent('Returned');
    expect(orders[2]).toHaveTextContent('1 item · Paid in full');
  });

  it('says there are no orders yet', async () => {
    await open('/orders', { 'GET /api/orders': [] });
    expect(await screen.findByText('You have no orders yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start shopping' })).toHaveAttribute('href', '/');
  });

  it('has the account menu, with this page marked', async () => {
    await open('/orders');
    const menu = within(screen.getByRole('navigation', { name: 'Account' }));
    expect(menu.getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
    expect(menu.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/account');
  });
});

describe('the profile', () => {
  it('saves the name and the phone', async () => {
    const { user, api } = await open('/account', { 'PATCH /api/me': (request: MockRequest) => ({ ...MAYA, ...(request.body as object) }) });
    const name = await screen.findByRole('textbox', { name: 'Full name' });
    expect(name).toHaveValue('Maya Thompson');
    await user.clear(name);
    await user.type(name, 'Maya T. Thompson');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Your details were saved.')).toBeInTheDocument();
    expect(api.sent('PATCH /api/me')[0]!.body).toEqual({ name: 'Maya T. Thompson', email: MAYA.email, phone: '(828) 555-0142' });
    expect(screen.getByRole('link', { name: 'Your account, Maya' })).toBeInTheDocument();
  });

  it('shows the account type as text, with no field', async () => {
    await open('/account');
    const details = within(await screen.findByRole('form', { name: 'Your details' }));
    expect(details.getByText('Account type').parentElement).toHaveTextContent('Customer');
    expect(details.queryByRole('combobox')).toBeNull();
    expect(details.getAllByRole('textbox').map((input) => input.getAttribute('name'))).toEqual(['name', 'email', 'phone']);
  });

  it('shows the server\'s error on the email field', async () => {
    const { user } = await open('/account', { 'PATCH /api/me': () => refusal(409, 'Check the highlighted fields', { email: 'An account with this email already exists' }) });
    await user.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('An account with this email already exists')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeInvalid();
  });

  it('adds, edits and removes an address, asking before removing', async () => {
    let addresses: Address[] = [...ADDRESSES];
    const { user, api } = await open('/account', {
      'GET /api/me/addresses': () => addresses,
      'POST /api/me/addresses': (request: MockRequest) => {
        const created = { id: 3, unit: null, isDefault: false, ...(request.body as object) } as Address;
        addresses = [...addresses, created];
        return new Response(JSON.stringify(created), { status: 201 });
      },
      'PUT /api/me/addresses/2': (request: MockRequest) => {
        addresses = addresses.map((address) => (address.id === 2 ? { ...address, ...(request.body as object) } : address));
        return addresses[1];
      },
      'DELETE /api/me/addresses/2': () => {
        addresses = addresses.filter((address) => address.id !== 2);
        return new Response(null, { status: 204 });
      },
    });
    const list = () => within(screen.getByRole('list', { name: 'Addresses' })).getAllByRole('listitem');
    await waitFor(() => expect(list()).toHaveLength(2));
    expect(list()[0]).toHaveTextContent('HomeDefault214 Haywood Rd, Apt 3BAsheville, NC 28806');

    await user.click(screen.getByRole('button', { name: 'Add address' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Add address' }));
    await user.type(dialog.getByRole('textbox', { name: 'Label' }), 'Studio');
    await user.type(dialog.getByRole('textbox', { name: 'Street address' }), '12 Wall St');
    await user.type(dialog.getByRole('textbox', { name: 'City' }), 'Asheville');
    await user.type(dialog.getByRole('textbox', { name: 'ZIP code' }), '28801');
    await user.click(dialog.getByRole('button', { name: 'Save address' }));
    await waitFor(() => expect(list()).toHaveLength(3));
    expect(api.sent('POST /api/me/addresses')[0]!.body).toEqual({ label: 'Studio', street: '12 Wall St', unit: null, city: 'Asheville', state: 'NC', zip: '28801', isDefault: false });

    await user.click(within(list()[1]!).getByRole('button', { name: 'Edit' }));
    const edit = within(screen.getByRole('dialog', { name: 'Edit address' }));
    expect(edit.getByRole('textbox', { name: 'Street address' })).toHaveValue('45 Patton Ave');
    await user.clear(edit.getByRole('textbox', { name: 'Apt, suite' }));
    await user.click(edit.getByRole('button', { name: 'Save address' }));
    await waitFor(() => expect(list()[1]).toHaveTextContent('Work45 Patton AveAsheville, NC 28801'));

    await user.click(within(list()[1]!).getByRole('button', { name: 'Remove' }));
    const confirm = within(screen.getByRole('alertdialog', { name: 'Remove this address?' }));
    await user.click(confirm.getByRole('button', { name: 'Keep it' }));
    expect(list()).toHaveLength(3);
    await user.click(within(list()[1]!).getByRole('button', { name: 'Remove' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove address' }));
    await waitFor(() => expect(list().map((item) => within(item).getByRole('heading').textContent)).toEqual(['Home', 'Studio']));
  });

  it('changes the password, and shows the error of the current one on its field', async () => {
    let tries = 0;
    const { user } = await open('/account', { 'PUT /api/me/password': () => (tries++ === 0 ? refusal(422, 'Check the highlighted fields', { currentPassword: 'This is not your current password' }) : new Response(null, { status: 204 })) });
    await user.type(await screen.findByLabelText('Current password'), 'wrong-password');
    await user.type(screen.getByLabelText('New password'), 'a-brand-new-password');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('This is not your current password')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Your password was changed.')).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });

  it('signs out, ends the session on the server and shows the guest header', async () => {
    const { user, api } = await open('/account', { 'POST /api/auth/signout': () => new Response(null, { status: 204 }) });
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await within(screen.getByRole('banner')).findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(api.sent('POST /api/auth/signout')).toHaveLength(1);
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/);
  });

  it('stays signed in, and says so, when the server could not end the session', async () => {
    const { user } = await open('/account', { 'POST /api/auth/signout': () => new Response('{}', { status: 500 }) });
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('You could not be signed out. Try again.');
    expect(screen.getByTestId('location')).toHaveTextContent('/account');
    expect(within(screen.getByRole('banner')).queryByRole('link', { name: 'Sign in' })).toBeNull();
  });

  it('forgets what was typed at the checkout when the customer signs out', async () => {
    sessionStorage.setItem('cartworks.checkout.v1', JSON.stringify({ userId: 3, name: 'Maya Thompson', street: '214 Haywood Rd' }));
    const { user } = await open('/account', { 'POST /api/auth/signout': () => new Response(null, { status: 204 }) });
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await within(screen.getByRole('banner')).findByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(sessionStorage.getItem('cartworks.checkout.v1')).toBeNull();
  });
});
