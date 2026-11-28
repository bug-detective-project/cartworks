import { describe, expect, it } from 'vitest';
import { Product } from '../entities/Product.ts';
import { User } from '../entities/User.ts';
import { useApi } from '../test/api.ts';
import type { Visitor } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

const OWNER = 'daniel@alderandfinch.example';
const STAFF = 'priya@alderandfinch.example';
const MAYA = 'maya.thompson@example.com';

/** Every route of the store admin, with a body the contract accepts. */
const ROUTES: [method: keyof Pick<Visitor, 'get' | 'post' | 'put' | 'patch' | 'delete'>, url: string, body?: object][] = [
  ['get', '/api/admin/summary'],
  ['get', '/api/admin/orders'],
  ['patch', '/api/admin/orders/1', { status: 'shipped' }],
  ['patch', '/api/admin/returns/1', { decision: 'approve' }],
  ['get', '/api/admin/products'],
  ['post', '/api/admin/products', { name: 'Egg Timer', description: 'Three minutes of sand.', priceCents: 900, stock: 10, categoryId: 1 }],
  ['patch', '/api/admin/products/1', { priceCents: 11900 }],
  ['delete', '/api/admin/products/1'],
  ['get', '/api/admin/coupons'],
  ['post', '/api/admin/coupons', { code: 'SPRING10', kind: 'percent', value: 10 }],
  ['delete', '/api/admin/coupons/1'],
  ['get', '/api/admin/users'],
  ['put', '/api/admin/users/3/role', { role: 'staff' }],
];
const call = (visitor: Visitor, [method, url, body]: (typeof ROUTES)[number]) =>
  method === 'get' || method === 'delete' ? visitor[method](url) : visitor[method](url, body);

describe('who may use the store admin', () => {
  const api = useApi();

  it('asks a guest to sign in, on every admin route', async () => {
    for (const route of ROUTES) {
      expect((await call(api, route)).status, `${route[0]} ${route[1]}`).toBe(401);
    }
  });

  it('a customer gets 403 on every admin route, and changes nothing', async () => {
    const maya = await api.as(MAYA);
    for (const route of ROUTES) {
      const answer = await call(maya, route);
      expect(answer.status, `${route[0]} ${route[1]}`).toBe(403);
      expect(answer.body).toEqual({ error: 'You cannot do this' });
    }
    expect(await api.dataSource().getRepository(Product).count()).toBe(24);
    expect((await api.dataSource().getRepository(User).findOneByOrFail({ id: 3 })).role).toBe('customer');
  });

  it('staff manages orders, products and coupons but gets 403 on people', async () => {
    const staff = await api.as(STAFF);
    expect((await staff.get('/api/admin/summary')).status).toBe(200);
    expect((await staff.get('/api/admin/products')).status).toBe(200);
    expect((await staff.get('/api/admin/coupons')).status).toBe(200);
    expect((await staff.get('/api/admin/users')).status).toBe(403);
    expect((await staff.put('/api/admin/users/3/role', { role: 'staff' })).status).toBe(403);
  });

  it('the owner lists everyone and changes a role, but not their own', async () => {
    const owner = await api.as(OWNER);
    const list = await owner.get<{ id: number; email: string; role: string }[]>('/api/admin/users');
    expectContract('adminListUsers', list);
    expect(list.body).toHaveLength(8);
    expect(list.body[0]).not.toHaveProperty('passwordHash');
    const maya = list.body.find((user) => user.email === MAYA)!;

    const changed = await owner.put(`/api/admin/users/${maya.id}/role`, { role: 'staff' });
    expectContract('adminUpdateRole', changed);
    expect(changed.body).toMatchObject({ email: MAYA, role: 'staff' });
    // The new role is in effect on her very next request, with the session she already had.
    expect((await (await api.as(MAYA)).get('/api/admin/summary')).status).toBe(200);

    const me = list.body.find((user) => user.email === OWNER)!;
    const own = await owner.put(`/api/admin/users/${me.id}/role`, { role: 'customer' });
    expectContract('adminUpdateRole', own);
    expect(own.status).toBe(422);
    expect(own.body).toMatchObject({ fields: { role: 'You cannot change your own role' } });
    expect((await owner.put('/api/admin/users/999999/role', { role: 'staff' })).status).toBe(404);
  });
});

describe('the store admin', () => {
  const api = useApi();

  it('the summary counts the orders of today, the orders to ship, the return requests and the low stock', async () => {
    const answer = await (await api.as(STAFF)).get('/api/admin/summary');
    // Today: Maya's order and Jordan's plates. Processing: Maya's and Elena's.
    expect(answer.body).toMatchObject({ ordersToday: 2, toShip: 2, returnRequests: 1, lowStock: 3 });
  });

  it('lists every order with its customer, the newest first', async () => {
    const answer = await (await api.as(STAFF)).get<{ placedOn: string; customer: { name: string } }[]>('/api/admin/orders');
    expectContract('adminListOrders', answer);
    expect(answer.body).toHaveLength(10);
    expect(answer.body.map((order) => order.placedOn)).toEqual([...answer.body.map((order) => order.placedOn)].sort().reverse());
    expect(new Set(answer.body.map((order) => order.customer.name)).size).toBe(6);
  });

  it('delivering an order records the day; shipping it does not', async () => {
    const staff = await api.as(STAFF);
    const [newest] = (await staff.get<{ id: number }[]>('/api/admin/orders')).body;
    const shipped = await staff.patch(`/api/admin/orders/${newest!.id}`, { status: 'shipped' });
    expectContract('adminUpdateOrder', shipped);
    expect(shipped.body).toMatchObject({ status: 'shipped', deliveredOn: null });
    expect((await staff.patch(`/api/admin/orders/${newest!.id}`, { status: 'delivered' })).body).toMatchObject({ status: 'delivered', deliveredOn: '2026-11-27' });
    expect((await staff.patch('/api/admin/orders/999999', { status: 'shipped' })).status).toBe(404);
  });

  it('canceling an order gives its stock back, once, and a canceled order stays canceled', async () => {
    const staff = await api.as(STAFF);
    const products = api.dataSource().getRepository(Product);
    const before = (await products.findOneByOrFail({ slug: 'pour-over-kettle' })).stock;
    const elena = (await staff.get<{ id: number; customer: { name: string } }[]>('/api/admin/orders')).body.find((order) => order.customer.name === 'Elena Ruiz')!;

    expect((await staff.patch(`/api/admin/orders/${elena.id}`, { status: 'canceled' })).body).toMatchObject({ status: 'canceled' });
    expect((await products.findOneByOrFail({ slug: 'pour-over-kettle' })).stock).toBe(before + 1);
    const reopened = await staff.patch(`/api/admin/orders/${elena.id}`, { status: 'processing' });
    expectContract('adminUpdateOrder', reopened);
    expect(reopened.status).toBe(409);
    expect(reopened.body).toEqual({ error: 'A canceled order cannot be reopened' });
    expect((await staff.patch(`/api/admin/orders/${elena.id}`, { status: 'canceled' })).status).toBe(200);
    expect((await products.findOneByOrFail({ slug: 'pour-over-kettle' })).stock).toBe(before + 1);
  });

  it('a delivered order is not canceled: the goods are with the customer, and the stock stays as it is', async () => {
    const staff = await api.as(STAFF);
    const products = api.dataSource().getRepository(Product);
    const elena = (await staff.get<{ id: number; customer: { name: string } }[]>('/api/admin/orders')).body.find((order) => order.customer.name === 'Elena Ruiz')!;
    await staff.patch(`/api/admin/orders/${elena.id}`, { status: 'delivered' });
    const before = (await products.findOneByOrFail({ slug: 'pour-over-kettle' })).stock;

    const canceled = await staff.patch(`/api/admin/orders/${elena.id}`, { status: 'canceled' });
    expectContract('adminUpdateOrder', canceled);
    expect(canceled.status).toBe(409);
    expect(canceled.body).toEqual({ error: 'A delivered order cannot be canceled' });
    // Not through another status either.
    await staff.patch(`/api/admin/orders/${elena.id}`, { status: 'shipped' });
    expect((await staff.patch(`/api/admin/orders/${elena.id}`, { status: 'canceled' })).status).toBe(409);
    expect((await products.findOneByOrFail({ slug: 'pour-over-kettle' })).stock).toBe(before);
  });

  it('the team approves the return the sample shop has waiting: the stock comes back and the decision is final', async () => {
    const staff = await api.as(STAFF);
    const products = api.dataSource().getRepository(Product);
    const orders = (await staff.get<{ returns: { id: number; status: string }[] }[]>('/api/admin/orders')).body;
    const waiting = orders.flatMap((order) => order.returns).find((request) => request.status === 'requested')!;
    const before = (await products.findOneByOrFail({ slug: 'enameled-dutch-oven-5-5-qt' })).stock;

    const approved = await staff.patch(`/api/admin/returns/${waiting.id}`, { decision: 'approve' });
    expectContract('adminDecideReturn', approved);
    expect(approved.body).toMatchObject({ id: waiting.id, status: 'approved', decidedOn: '2026-11-27' });
    expect((await products.findOneByOrFail({ slug: 'enameled-dutch-oven-5-5-qt' })).stock).toBe(before + 1);
    // The shop shows the unit that came back at once.
    expect((await api.get<{ stock: number }>('/api/products/enameled-dutch-oven-5-5-qt')).body.stock).toBe(before + 1);

    const again = await staff.patch(`/api/admin/returns/${waiting.id}`, { decision: 'refuse' });
    expectContract('adminDecideReturn', again);
    expect(again.status).toBe(409);
    expect(again.body).toEqual({ error: 'This return was already decided' });
    expect((await staff.patch('/api/admin/returns/999999', { decision: 'approve' })).status).toBe(404);
  });

  it('a refused return gives no stock back', async () => {
    const staff = await api.as(STAFF);
    const products = api.dataSource().getRepository(Product);
    const orders = (await staff.get<{ returns: { id: number; status: string }[] }[]>('/api/admin/orders')).body;
    const waiting = orders.flatMap((order) => order.returns).find((request) => request.status === 'requested')!;
    const before = (await products.findOneByOrFail({ slug: 'enameled-dutch-oven-5-5-qt' })).stock;

    const refused = await staff.patch(`/api/admin/returns/${waiting.id}`, { decision: 'refuse' });
    expectContract('adminDecideReturn', refused);
    expect(refused.body).toMatchObject({ status: 'refused', decidedOn: '2026-11-27' });
    expect((await products.findOneByOrFail({ slug: 'enameled-dutch-oven-5-5-qt' })).stock).toBe(before);
  });

  it('keeps the day an order was first delivered: marking it again does not restart the 30 days of a return', async () => {
    const staff = await api.as(STAFF);
    const delivered = (await staff.get<{ id: number; status: string; deliveredOn: string | null }[]>('/api/admin/orders')).body.find(
      (order) => order.status === 'delivered' && order.deliveredOn !== null && order.deliveredOn !== '2026-11-27',
    )!;
    await staff.patch(`/api/admin/orders/${delivered.id}`, { status: 'shipped' });
    const again = await staff.patch(`/api/admin/orders/${delivered.id}`, { status: 'delivered' });
    expect(again.body).toMatchObject({ status: 'delivered', deliveredOn: delivered.deliveredOn });
  });

  it('lists hidden products too, creates one, hides it and removes it', async () => {
    const staff = await api.as(STAFF);
    const created = await staff.post<{ id: number; slug: string }>('/api/admin/products', {
      name: 'Egg Timer',
      description: 'Three minutes of sand.',
      priceCents: 900,
      stock: 10,
      categoryId: 1,
    });
    expectContract('adminCreateProduct', created);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ slug: 'egg-timer', category: 'cookware', active: true, images: [], ratingCount: 0, ratingAverage: null });
    expect((await api.get<{ items: unknown[] }>('/api/products')).body.items).toHaveLength(25);

    const twice = await staff.post('/api/admin/products', { name: 'egg timer', description: 'Again.', priceCents: 900, stock: 1, categoryId: 1 });
    expectContract('adminCreateProduct', twice);
    expect(twice.status).toBe(409);
    expect(twice.body).toMatchObject({ fields: { name: 'A product with this name already exists' } });

    await staff.patch(`/api/admin/products/${created.body.id}`, { active: false });
    const all = await staff.get<{ slug: string; active: boolean }[]>('/api/admin/products');
    expectContract('adminListProducts', all);
    expect(all.body.find((product) => product.slug === 'egg-timer')).toMatchObject({ active: false });

    const removed = await staff.delete(`/api/admin/products/${created.body.id}`);
    expectContract('adminDeleteProduct', removed);
    expect(removed.status).toBe(204);
    expect((await staff.get<unknown[]>('/api/admin/products')).body).toHaveLength(24);
    expect((await staff.delete(`/api/admin/products/${created.body.id}`)).status).toBe(404);
  });

  it('refuses a product whose name or description is only spaces, when adding and when changing', async () => {
    const staff = await api.as(STAFF);
    const added = await staff.post('/api/admin/products', { name: '   ', description: ' ', priceCents: 900, stock: 1, categoryId: 1 });
    expectContract('adminCreateProduct', added);
    expect(added.status).toBe(422);
    expect(added.body).toMatchObject({ fields: { name: 'Enter the name of the product', description: 'Describe the product in a sentence or two' } });
    const changed = await staff.patch('/api/admin/products/1', { name: '  ' });
    expectContract('adminUpdateProduct', changed);
    expect(changed.status).toBe(422);
    expect(changed.body).toMatchObject({ fields: { name: 'Enter the name of the product' } });
    expect((await api.dataSource().getRepository(Product).findOneByOrFail({ id: 1 })).name).toBe('Enameled Dutch Oven, 5.5 qt');
  });

  it('a name that differs only after a comma is another product, with its own address', async () => {
    const staff = await api.as(STAFF);
    const created = await staff.post<{ slug: string }>('/api/admin/products', { name: 'Dinner Plates, set of 8', description: 'Eight of them.', priceCents: 9800, stock: 5, categoryId: 2 });
    expect(created.status).toBe(201);
    expect(created.body.slug).toBe('dinner-plates-set-of-8');
    // The same name again is still refused.
    const again = await staff.post('/api/admin/products', { name: 'dinner plates, SET of 8', description: 'Eight more.', priceCents: 9800, stock: 5, categoryId: 2 });
    expect(again.status).toBe(409);
  });

  it('removing a product leaves the orders that have it as they were', async () => {
    const staff = await api.as(STAFF);
    const blanket = (await api.get<{ id: number }>('/api/products/wool-throw-blanket')).body;
    expect((await staff.delete(`/api/admin/products/${blanket.id}`)).status).toBe(204);
    expect((await api.get('/api/products/wool-throw-blanket')).status).toBe(404);
    const orders = (await (await api.as(MAYA)).get<{ items: { name: string }[] }[]>('/api/orders')).body;
    expect(orders.flatMap((order) => order.items.map((item) => item.name))).toContain('Wool Throw Blanket');
  });

  it('lists the coupons with their uses, creates one in capital letters and removes it', async () => {
    const staff = await api.as(STAFF);
    const list = await staff.get<{ id: number; code: string; uses: number; description: string }[]>('/api/admin/coupons');
    expectContract('adminListCoupons', list);
    expect(list.body.map((coupon) => [coupon.code, coupon.uses, coupon.description])).toEqual([
      ['WELCOME10', 1, '10% off'],
      ['COZY15', 0, '$15.00 off'],
      ['HARVEST20', 0, '20% off'],
    ]);

    const created = await staff.post<{ id: number }>('/api/admin/coupons', { code: 'spring10', kind: 'percent', value: 10, minOrderCents: 5000, onePerCustomer: true });
    expectContract('adminCreateCoupon', created);
    expect(created.body).toMatchObject({ code: 'SPRING10', minOrderCents: 5000, validUntil: null, onePerCustomer: true, active: true, uses: 0 });
    const teapot = (await api.get<{ id: number }>('/api/products/cast-iron-teapot')).body.id;
    expect((await api.post('/api/coupons/validate', { code: 'SPRING10', items: [{ productId: teapot, quantity: 1 }] })).body).toMatchObject({ discountCents: 620 });

    const twice = await staff.post('/api/admin/coupons', { code: 'SPRING10', kind: 'amount', value: 500 });
    expect(twice.status).toBe(409);
    expect(twice.body).toMatchObject({ fields: { code: 'A coupon with this code already exists' } });
    const tooMuch = await staff.post('/api/admin/coupons', { code: 'ALLFREE', kind: 'percent', value: 101 });
    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body).toMatchObject({ fields: { value: 'A percentage goes from 1 to 100' } });

    const removed = await staff.delete(`/api/admin/coupons/${created.body.id}`);
    expectContract('adminDeleteCoupon', removed);
    expect(removed.status).toBe(204);
    expect((await api.post('/api/coupons/validate', { code: 'SPRING10', items: [{ productId: teapot, quantity: 1 }] })).status).toBe(422);
  });
});
