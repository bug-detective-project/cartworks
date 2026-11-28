import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AdminProduct, Coupon, Order, User } from './api/types.ts';
import { ADMIN_PRODUCTS, ADMIN_ROUTES, COUPON_LIST, DANIEL, DELIVERED, ORDER, PEOPLE, NORA, RETURN_ORDER, refusal } from './test/mockApi.ts';
import type { MockRequest } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const open = (path: string, routes = {}, user: User = NORA) => renderApp(path, { user, routes: { ...ADMIN_ROUTES, ...routes } });
const rows = (name: string) => within(screen.getByRole('table', { name })).getAllByRole('row').slice(1);

describe('the store admin: orders', () => {
  it('shows the four numbers of the day', async () => {
    await open('/admin');
    expect(await screen.findByRole('heading', { level: 1, name: 'Store admin' })).toBeInTheDocument();
    expect(screen.getByText('Signed in as Nora Whitfield')).toBeInTheDocument();
    const numbers = await screen.findByRole('list', { name: 'Today' });
    expect(within(numbers).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Sales today$1,284.6011 orders',
      'To ship7Orders still processing',
      'Return requests1Waiting for a decision',
      'Low stock3Products under 5 units',
    ]);
  });

  it('keeps the table a table for a screen reader, also where it is drawn as cards', async () => {
    await open('/admin/orders');
    await waitFor(() => expect(rows('Orders')).toHaveLength(2));
    const table = screen.getByRole('table', { name: 'Orders' });
    // The roles are written out: a phone draws rows and cells as blocks, and a browser then stops treating them as a table.
    expect(table).toHaveAttribute('role', 'table');
    expect([...table.querySelectorAll('thead, tbody')].every((group) => group.getAttribute('role') === 'rowgroup')).toBe(true);
    expect([...table.querySelectorAll('tr')].every((row) => row.getAttribute('role') === 'row')).toBe(true);
    expect([...table.querySelectorAll('th')].every((heading) => heading.getAttribute('role') === 'columnheader')).toBe(true);
    expect([...table.querySelectorAll('td')].every((cell) => cell.getAttribute('role') === 'cell')).toBe(true);
  });

  it('lists the orders with customer, payment and total', async () => {
    await open('/admin/orders');
    await waitFor(() => expect(rows('Orders')).toHaveLength(2));
    const [first, second] = rows('Orders');
    expect(first).toHaveTextContent('AF-10010');
    expect(first).toHaveTextContent('Maya Thompson');
    expect(first).toHaveTextContent('Nov 27, 2026');
    expect(first).toHaveTextContent('Pay in 4 · 1 of 4');
    expect(first).toHaveTextContent('$183.93');
    expect(within(first!).getByRole('link', { name: 'View' })).toHaveAttribute('href', '/orders/10');
    expect(second).toHaveTextContent('Paid in full');
    expect(second).toHaveTextContent('Return requested');
  });

  it('changes an order\'s status', async () => {
    let order: Order = ORDER;
    const { user, api } = await open('/admin/orders', {
      'GET /api/admin/orders': () => [order, RETURN_ORDER],
      'PATCH /api/admin/orders/10': (request: MockRequest) => {
        order = { ...ORDER, status: (request.body as { status: Order['status'] }).status };
        return order;
      },
    });
    const status = await screen.findByRole('combobox', { name: 'Status of AF-10010' });
    expect(status).toHaveValue('processing');
    await user.selectOptions(status, 'Shipped');
    await waitFor(() => expect(api.sent('PATCH /api/admin/orders/10')).toHaveLength(1));
    expect(api.sent('PATCH /api/admin/orders/10')[0]!.body).toEqual({ status: 'shipped' });
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Status of AF-10010' })).toHaveValue('shipped'));
  });

  it('shows why a status could not be changed', async () => {
    const { user } = await open('/admin/orders', { 'PATCH /api/admin/orders/10': () => refusal(409, 'A canceled order cannot be reopened') });
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Status of AF-10010' }), 'Delivered');
    expect(await screen.findByRole('alert')).toHaveTextContent('A canceled order cannot be reopened');
  });

  it('asks before canceling an order, and cancels only after the answer', async () => {
    const { user, api } = await open('/admin/orders', { 'PATCH /api/admin/orders/10': () => ({ ...ORDER, status: 'canceled' }) });
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Status of AF-10010' }), 'Canceled');
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Cancel order AF-10010?' }));
    expect(dialog.getByText(/cannot be reopened/)).toBeInTheDocument();
    expect(api.sent('PATCH /api/admin/orders/10')).toHaveLength(0);
    await user.click(dialog.getByRole('button', { name: 'Keep order' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(api.sent('PATCH /api/admin/orders/10')).toHaveLength(0);
    expect(screen.getByRole('combobox', { name: 'Status of AF-10010' })).toHaveValue('processing');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Status of AF-10010' }), 'Canceled');
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel order' }));
    await waitFor(() => expect(api.sent('PATCH /api/admin/orders/10')[0]?.body).toEqual({ status: 'canceled' }));
  });

  it('does not offer to cancel an order that was delivered', async () => {
    await open('/admin/orders', { 'GET /api/admin/orders': () => [DELIVERED] });
    const status = await screen.findByRole('combobox', { name: 'Status of AF-10011' });
    expect(within(status).getByRole('option', { name: 'Canceled' })).toBeDisabled();
    expect(within(status).getByRole('option', { name: 'Shipped' })).toBeEnabled();
  });

  it('does not take a second decision while the first is on its way', async () => {
    let release = () => {};
    const { user, api } = await open('/admin/orders', {
      'PATCH /api/admin/returns/2': () => new Promise((resolve) => (release = () => resolve({ ...RETURN_ORDER.returns[0]!, status: 'approved', decidedOn: '2026-11-27' }))),
    });
    await waitFor(() => expect(rows('Orders')).toHaveLength(2));
    const row = within(rows('Orders')[1]!);
    await user.click(row.getByRole('button', { name: 'Approve return' }));
    expect(row.getByRole('button', { name: 'Approve return' })).toBeDisabled();
    expect(row.getByRole('button', { name: 'Refuse return' })).toBeDisabled();
    release();
    await waitFor(() => expect(api.sent('PATCH /api/admin/returns/2')).toHaveLength(1));
  });

  it('approves a return request', async () => {
    let order: Order = RETURN_ORDER;
    const { user, api } = await open('/admin/orders', {
      'GET /api/admin/orders': () => [ORDER, order],
      'PATCH /api/admin/returns/2': (request: MockRequest) => {
        const decided = { ...RETURN_ORDER.returns[0]!, status: (request.body as { decision: string }).decision === 'approve' ? 'approved' : 'refused', decidedOn: '2026-11-27' } as const;
        order = { ...RETURN_ORDER, returns: [decided] };
        return decided;
      },
    });
    await waitFor(() => expect(rows('Orders')).toHaveLength(2));
    const row = within(rows('Orders')[1]!);
    expect(row.getByText(/Refund of \$138\.03/)).toBeInTheDocument();
    await user.click(row.getByRole('button', { name: 'Approve return' }));
    await waitFor(() => expect(api.sent('PATCH /api/admin/returns/2')[0]?.body).toEqual({ decision: 'approve' }));
    await waitFor(() => expect(rows('Orders')[1]).toHaveTextContent('Returned'));
    expect(within(rows('Orders')[1]!).queryByRole('button', { name: 'Approve return' })).toBeNull();
  });
});

describe('the store admin: products', () => {
  it('edits a product\'s price and shows the new one', async () => {
    let products: AdminProduct[] = ADMIN_PRODUCTS;
    const { user, api } = await open('/admin/products', {
      'GET /api/admin/products': () => products,
      'PATCH /api/admin/products/1': (request: MockRequest) => {
        products = products.map((product) => (product.id === 1 ? { ...product, ...(request.body as object) } : product));
        return products[0];
      },
    });
    await waitFor(() => expect(rows('Products')).toHaveLength(6));
    expect(rows('Products')[0]).toHaveTextContent('Enameled Dutch Oven, 5.5 qtCookware$129.0024Active');
    expect(rows('Products')[4]).toHaveTextContent('3 left');
    expect(rows('Products')[5]).toHaveTextContent('Sold outHidden');

    await user.click(within(rows('Products')[0]!).getByRole('button', { name: 'Edit Enameled Dutch Oven, 5.5 qt' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Edit product' }));
    const price = dialog.getByRole('textbox', { name: 'Price' });
    expect(price).toHaveValue('129.00');
    await user.clear(price);
    await user.type(price, '119');
    await user.click(dialog.getByRole('button', { name: 'Save product' }));

    await waitFor(() => expect(rows('Products')[0]).toHaveTextContent('$119.00'));
    // Only what changed is sent: the stock on screen may be older than the shop's, and saving a price must not put it back.
    expect(api.sent('PATCH /api/admin/products/1')[0]!.body).toEqual({ priceCents: 11900 });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a refusal about something the form has no field for', async () => {
    const { user } = await open('/admin/products', {
      'PATCH /api/admin/products/1': () => refusal(422, 'Check the highlighted fields', { compareAtCents: 'The price before the sale must be above the price' }),
    });
    await waitFor(() => expect(rows('Products')).toHaveLength(6));
    await user.click(within(rows('Products')[0]!).getByRole('button', { name: 'Edit Enameled Dutch Oven, 5.5 qt' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Edit product' }));
    await user.clear(dialog.getByRole('textbox', { name: 'Price' }));
    await user.type(dialog.getByRole('textbox', { name: 'Price' }), '500');
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('The price before the sale must be above the price');
    expect(dialog.getByRole('button', { name: 'Save product' })).toBeEnabled();
  });

  it('closes without sending when nothing was changed', async () => {
    const { user, api } = await open('/admin/products');
    await waitFor(() => expect(rows('Products')).toHaveLength(6));
    await user.click(within(rows('Products')[0]!).getByRole('button', { name: 'Edit Enameled Dutch Oven, 5.5 qt' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Edit product' })).getByRole('button', { name: 'Save product' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.sent('PATCH /api/admin/products/1')).toHaveLength(0);
  });

  it('refuses a price that is not an amount, before sending', async () => {
    const { user, api } = await open('/admin/products', { 'PATCH /api/admin/products/1': () => ADMIN_PRODUCTS[0] });
    await waitFor(() => expect(rows('Products')).toHaveLength(6));
    await user.click(within(rows('Products')[0]!).getByRole('button', { name: 'Edit Enameled Dutch Oven, 5.5 qt' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Edit product' }));
    await user.clear(dialog.getByRole('textbox', { name: 'Price' }));
    await user.type(dialog.getByRole('textbox', { name: 'Price' }), 'cheap');
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    expect(await dialog.findByText('Enter an amount like 129.00')).toBeInTheDocument();
    expect(api.sent('PATCH /api/admin/products/1')).toHaveLength(0);
  });

  it('adds a product', async () => {
    const { user, api } = await open('/admin/products', { 'POST /api/admin/products': (request: MockRequest) => new Response(JSON.stringify({ ...ADMIN_PRODUCTS[0], id: 30, ...(request.body as object) }), { status: 201 }) });
    await user.click(await screen.findByRole('button', { name: 'New product' }));
    const dialog = within(screen.getByRole('dialog', { name: 'New product' }));
    await user.type(dialog.getByRole('textbox', { name: 'Name' }), 'Egg Timer');
    await user.type(dialog.getByRole('textbox', { name: 'Description' }), 'Three minutes of sand.');
    await user.type(dialog.getByRole('textbox', { name: 'Price' }), '9');
    await user.type(dialog.getByRole('spinbutton', { name: 'Stock' }), '10');
    await user.selectOptions(dialog.getByRole('combobox', { name: 'Department' }), 'Home');
    await user.click(dialog.getByRole('button', { name: 'Save product' }));
    await waitFor(() => expect(api.sent('POST /api/admin/products')).toHaveLength(1));
    expect(api.sent('POST /api/admin/products')[0]!.body).toEqual({ name: 'Egg Timer', description: 'Three minutes of sand.', priceCents: 900, stock: 10, categoryId: 4, active: true });
  });

  it('asks before deleting a product', async () => {
    const { user, api } = await open('/admin/products', { 'DELETE /api/admin/products/2': () => new Response(null, { status: 204 }) });
    await waitFor(() => expect(rows('Products')).toHaveLength(6));
    await user.click(within(rows('Products')[1]!).getByRole('button', { name: 'Delete Cast Iron Skillet, 10 in' }));
    const dialog = within(screen.getByRole('alertdialog', { name: 'Delete this product?' }));
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(api.sent('DELETE /api/admin/products/2')).toHaveLength(0);
    await user.click(within(rows('Products')[1]!).getByRole('button', { name: 'Delete Cast Iron Skillet, 10 in' }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete product' }));
    await waitFor(() => expect(api.sent('DELETE /api/admin/products/2')).toHaveLength(1));
  });
});

describe('the store admin: coupons', () => {
  it('lists the coupons with their rules, uses and whether they still work', async () => {
    await open('/admin/coupons');
    await waitFor(() => expect(rows('Coupons')).toHaveLength(3));
    expect(rows('Coupons').map((row) => row.textContent)).toEqual([
      'WELCOME1010% offOne per customer312Active',
      'COZY15$15.00 offOrders over $100.00 · until Dec 31, 202648Active',
      'HARVEST2020% offEnded Oct 31, 2026127Expired',
    ]);
  });

  it('creates a coupon and lists it', async () => {
    let coupons: Coupon[] = COUPON_LIST;
    const { user, api } = await open('/admin/coupons', {
      'GET /api/admin/coupons': () => coupons,
      'POST /api/admin/coupons': (request: MockRequest) => {
        const body = request.body as Partial<Coupon>;
        const created = { id: 4, validUntil: null, onePerCustomer: false, minOrderCents: 0, active: true, uses: 0, description: '10% off', ...body, code: body.code!.toUpperCase() } as Coupon;
        coupons = [...coupons, created];
        return new Response(JSON.stringify(created), { status: 201 });
      },
    });
    const form = within(await screen.findByRole('form', { name: 'New coupon' }));
    await user.type(form.getByRole('textbox', { name: 'Code' }), 'spring10');
    await user.type(form.getByRole('textbox', { name: 'Value' }), '10');
    await user.type(form.getByRole('textbox', { name: 'Minimum order' }), '50');
    await user.click(form.getByRole('checkbox', { name: 'One use per customer' }));
    await user.click(form.getByRole('button', { name: 'Create coupon' }));

    await waitFor(() => expect(rows('Coupons')).toHaveLength(4));
    expect(api.sent('POST /api/admin/coupons')[0]!.body).toEqual({ code: 'SPRING10', kind: 'percent', value: 10, minOrderCents: 5000, validUntil: null, onePerCustomer: true });
    expect(rows('Coupons')[3]).toHaveTextContent('SPRING10');
    expect(form.getByRole('textbox', { name: 'Code' })).toHaveValue('');
  });

  it('shows the server\'s error on the code field', async () => {
    const { user } = await open('/admin/coupons', { 'POST /api/admin/coupons': () => refusal(409, 'Check the highlighted fields', { code: 'A coupon with this code already exists' }) });
    const form = within(await screen.findByRole('form', { name: 'New coupon' }));
    await user.type(form.getByRole('textbox', { name: 'Code' }), 'WELCOME10');
    await user.type(form.getByRole('textbox', { name: 'Value' }), '10');
    await user.click(form.getByRole('button', { name: 'Create coupon' }));
    expect(await form.findByText('A coupon with this code already exists')).toBeInTheDocument();
    expect(form.getByRole('textbox', { name: 'Code' })).toBeInvalid();
  });
});

describe('the store admin: people and roles', () => {
  it('staff does not see People and roles', async () => {
    await open('/admin');
    const tabs = within(await screen.findByRole('navigation', { name: 'Store admin' }));
    expect(tabs.getAllByRole('link').map((link) => link.textContent)).toEqual(['Orders', 'Products', 'Coupons']);
    expect(tabs.getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows Not found to staff at the address of People and roles', async () => {
    await open('/admin/people');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('the owner changes a role after confirming', async () => {
    let people = PEOPLE;
    const { user, api } = await open(
      '/admin/people',
      {
        'GET /api/admin/users': () => people,
        'PUT /api/admin/users/3/role': (request: MockRequest) => {
          people = people.map((person) => (person.id === 3 ? { ...person, ...(request.body as { role: User['role'] }) } : person));
          return people[2];
        },
      },
      DANIEL,
    );
    await waitFor(() => expect(rows('People')).toHaveLength(3));
    const role = screen.getByRole('combobox', { name: 'Role of Maya Thompson' });
    expect(role).toHaveValue('customer');
    await user.selectOptions(role, 'Staff');
    const dialog = within(screen.getByRole('alertdialog', { name: 'Make Maya Thompson staff?' }));
    expect(api.sent('PUT /api/admin/users/3/role')).toHaveLength(0);
    await user.click(dialog.getByRole('button', { name: 'Change role' }));
    await waitFor(() => expect(api.sent('PUT /api/admin/users/3/role')[0]?.body).toEqual({ role: 'staff' }));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Role of Maya Thompson' })).toHaveValue('staff'));
  });

  it('changes nothing when the owner cancels', async () => {
    const { user, api } = await open('/admin/people', {}, DANIEL);
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Role of Maya Thompson' }), 'Owner');
    await user.click(within(screen.getByRole('alertdialog', { name: 'Make Maya Thompson owner?' })).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('combobox', { name: 'Role of Maya Thompson' })).toHaveValue('customer');
    expect(api.calls.filter((call) => call.method === 'PUT')).toHaveLength(0);
  });

  it('the owner cannot change their own role', async () => {
    await open('/admin/people', {}, DANIEL);
    await waitFor(() => expect(rows('People')).toHaveLength(3));
    expect(rows('People')[0]).toHaveTextContent('Daniel Reyes (you)');
    expect(rows('People')[0]).toHaveTextContent('Owner');
    expect(screen.queryByRole('combobox', { name: 'Role of Daniel Reyes' })).toBeNull();
    expect(within(await screen.findByRole('navigation', { name: 'Store admin' })).getByRole('link', { name: 'People and roles' })).toHaveAttribute('aria-current', 'page');
  });
});
