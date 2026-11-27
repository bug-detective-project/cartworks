import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_ROUTES, DELIVERED, MAYA, refusal } from './test/mockApi.ts';
import type { MockRequest } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const open = (path: string, routes = {}) => renderApp(path, { user: MAYA, routes: { ...ACCOUNT_ROUTES, ...routes } });

describe('an order', () => {
  it('shows the items, the totals and the schedule', async () => {
    await open('/orders/10');
    expect(await screen.findByRole('heading', { level: 1, name: 'Order AF-10010' })).toBeInTheDocument();
    expect(screen.getByText('Placed on November 27, 2026')).toBeInTheDocument();
    expect(screen.getByText('Processing', { selector: '[data-status]' })).toBeInTheDocument();
    const items = within(screen.getByRole('list', { name: 'Items' })).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Enameled Dutch Oven, 5.5 qtPersimmon · Qty 1 · $129.00 each$129.00',
      'Stoneware Cup & SaucerLagoon · Qty 2 · $22.00 each$44.00',
      'Beeswax Taper Candles, pairQty 1 · $18.00 each$18.00',
    ]);
    const payment = within(screen.getByRole('region', { name: 'Payment' }));
    expect(payment.getByText('Discount (WELCOME10)').parentElement).toHaveTextContent('−$19.10');
    expect(payment.getByText('Total').parentElement).toHaveTextContent('$183.93');
    const schedule = within(payment.getByRole('list', { name: 'Pay in 4 schedule' })).getAllByRole('listitem');
    expect(schedule.map((part) => part.textContent)).toEqual(['Nov 27, 2026Paid$45.99', 'Dec 11, 2026$45.98', 'Dec 25, 2026$45.98', 'Jan 8, 2027$45.98']);
    expect(screen.getByRole('region', { name: 'Ship to' })).toHaveTextContent('Maya Thompson214 Haywood Rd, Apt 3BAsheville, NC 28806');
    expect(screen.queryByText(/Your order is confirmed/)).toBeNull();
  });

  it('offers the return only for a delivered order', async () => {
    const processing = await open('/orders/10');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Request a return' })).toBeNull();
    processing.unmount();
    await open('/orders/11');
    expect(await screen.findByRole('button', { name: 'Request a return' })).toBeInTheDocument();
    expect(screen.getByText('Delivered', { selector: '[data-status]' })).toBeInTheDocument();
  });

  it('shows a returned order as returned, with its refund and nothing left to return', async () => {
    await open('/orders/1');
    expect(await screen.findByText('Returned', { selector: '[data-status]' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Returns' })).toHaveTextContent('Approved');
    expect(screen.getByRole('region', { name: 'Returns' })).toHaveTextContent('Refund of $57.78');
    expect(screen.queryByRole('button', { name: 'Request a return' })).toBeNull();
  });

  it('requests the return of one unit and shows the refund', async () => {
    let order = DELIVERED;
    const { user, api } = await open('/orders/11', {
      'GET /api/orders/11': () => order,
      'POST /api/orders/11/returns': (request: MockRequest) => {
        const body = request.body as { items: { orderItemId: number; quantity: number }[]; reason: string };
        const created = { id: 5, orderId: 11, status: 'requested', reason: body.reason, refundCents: 2119, requestedOn: '2026-11-27', decidedOn: null, items: body.items } as const;
        order = { ...DELIVERED, returns: [created], items: DELIVERED.items.map((item) => (item.id === 22 ? { ...item, returnableQuantity: 1 } : item)) };
        return new Response(JSON.stringify(created), { status: 201 });
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Request a return' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Request a return' }));
    await user.click(dialog.getByRole('checkbox', { name: /Stoneware Cup & Saucer/ }));
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Reason' }), 'Arrived damaged');
    await user.click(dialog.getByRole('button', { name: 'Request return' }));

    expect(await screen.findByText('Return requested', { selector: '[data-status]' })).toBeInTheDocument();
    expect(api.sent('POST /api/orders/11/returns')[0]!.body).toEqual({ items: [{ orderItemId: 22, quantity: 1 }], reason: 'Arrived damaged' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('region', { name: 'Returns' })).toHaveTextContent('Refund of $21.19');
  });

  it('asks to choose an item, and shows why the shop refused', async () => {
    const { user } = await open('/orders/11', { 'POST /api/orders/11/returns': () => refusal(409, 'Returns are accepted for 30 days after delivery.') });
    await user.click(await screen.findByRole('button', { name: 'Request a return' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Request a return' }));
    await user.click(dialog.getByRole('button', { name: 'Request return' }));
    expect(dialog.getByRole('alert')).toHaveTextContent('Choose at least one item');
    await user.click(dialog.getByRole('checkbox', { name: /Enameled Dutch Oven/ }));
    await user.click(dialog.getByRole('button', { name: 'Request return' }));
    expect(await dialog.findByText('Returns are accepted for 30 days after delivery.')).toBeInTheDocument();
  });

  it('says Order not found for an order that is not the customer’s', async () => {
    await open('/orders/999');
    expect(await screen.findByRole('heading', { level: 1, name: 'Order not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/orders');
  });
});
