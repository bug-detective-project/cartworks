import { describe, expect, it } from 'vitest';
import { Installment } from '../entities/Installment.ts';
import { Order } from '../entities/Order.ts';
import { OrderItem } from '../entities/OrderItem.ts';
import { Product } from '../entities/Product.ts';
import { useApi } from '../test/api.ts';
import type { Visitor } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

const MAYA = 'maya.thompson@example.com';
const JORDAN = 'jordan.blake@example.com';
const address = { name: 'Jordan Blake', street: '502 Merrimon Ave', unit: null, city: 'Asheville', state: 'NC', zip: '28804' };

interface OrderBody {
  id: number;
  number: string;
  status: string;
  totalCents: number;
  customer: { name: string; email: string };
  items: { name: string; quantity: number; discountCents: number; returnableQuantity: number }[];
  installments: { sequence: number; amountCents: number; paidOn: string | null }[];
}

describe('orders', () => {
  const api = useApi();
  const products = () => api.dataSource().getRepository(Product);
  const product = (slug: string) => products().findOneByOrFail({ slug });
  const idOf = async (slug: string) => (await product(slug)).id;
  const counts = async () => ({
    orders: await api.dataSource().getRepository(Order).count(),
    items: await api.dataSource().getRepository(OrderItem).count(),
    installments: await api.dataSource().getRepository(Installment).count(),
  });
  const place = (visitor: Visitor, body: object) => visitor.post<OrderBody>('/api/orders', { paymentPlan: 'full', address, ...body });

  it('places the order of the mocks with Pay in 4 and takes the stock', async () => {
    await products().update({ slug: 'beeswax-taper-candles' }, { stock: 2 });
    const jordan = await api.as(JORDAN);
    const answer = await place(jordan, {
      paymentPlan: 'pay_in_4',
      couponCode: 'WELCOME10',
      items: [
        { productId: await idOf('enameled-dutch-oven-5-5-qt'), quantity: 1, color: 'Persimmon' },
        { productId: await idOf('stoneware-cup-and-saucer'), quantity: 2, color: 'Lagoon' },
        { productId: await idOf('beeswax-taper-candles'), quantity: 1 },
      ],
    });
    expectContract('createOrder', answer);
    expect(answer.status).toBe(201);
    expect(answer.body).toMatchObject({
      number: `AF-${10000 + answer.body.id}`,
      status: 'processing',
      placedOn: '2026-11-27',
      deliveredOn: null,
      subtotalCents: 19100,
      discountCents: 1910,
      couponCode: 'WELCOME10',
      shippingCents: 0,
      taxCents: 1203,
      totalCents: 18393,
      paymentPlan: 'pay_in_4',
      shipTo: address,
      customer: { name: 'Jordan Blake', email: JORDAN },
      returns: [],
    });
    expect(answer.body.items.map((item) => [item.name, item.quantity, item.discountCents, item.returnableQuantity])).toEqual([
      ['Enameled Dutch Oven, 5.5 qt', 1, 1290, 1],
      ['Stoneware Cup & Saucer', 2, 440, 2],
      ['Beeswax Taper Candles, pair', 1, 180, 1],
    ]);
    // The first of the four payments is made with the order.
    expect(answer.body.installments.map((part) => [part.sequence, part.amountCents, part.paidOn])).toEqual([
      [1, 4599, '2026-11-27'],
      [2, 4598, null],
      [3, 4598, null],
      [4, 4598, null],
    ]);
    expect((await product('enameled-dutch-oven-5-5-qt')).stock).toBe(23);
    expect((await product('stoneware-cup-and-saucer')).stock).toBe(46);
    expect((await product('beeswax-taper-candles')).stock).toBe(1);
  });

  it('paid in full, an order has no installments', async () => {
    const answer = await place(await api.as(JORDAN), { items: [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }] });
    expect(answer.body).toMatchObject({ paymentPlan: 'full', totalCents: 7329, installments: [] });
  });

  it('shows the new stock in the shop at once, although the product was cached', async () => {
    expect((await api.get<{ stock: number }>('/api/products/cast-iron-teapot')).body.stock).toBe(15);
    await place(await api.as(JORDAN), { items: [{ productId: await idOf('cast-iron-teapot'), quantity: 2 }] });
    expect((await api.get<{ stock: number }>('/api/products/cast-iron-teapot')).body.stock).toBe(13);
  });

  it('stores nothing when a later item has no stock', async () => {
    const before = await counts();
    const jordan = await api.as(JORDAN);
    const answer = await place(jordan, {
      paymentPlan: 'pay_in_4',
      items: [
        { productId: await idOf('enameled-dutch-oven-5-5-qt'), quantity: 2 },
        { productId: await idOf('french-press-34-oz'), quantity: 4 },
      ],
    });
    expectContract('createOrder', answer);
    expect(answer.status).toBe(409);
    expect(answer.body).toEqual({ error: 'Some items are no longer available', fields: { items: 'Only 3 left of French Press, 34 oz' } });
    expect(await counts()).toEqual(before);
    expect((await product('enameled-dutch-oven-5-5-qt')).stock).toBe(24);
    expect((await product('french-press-34-oz')).stock).toBe(3);
    expect((await jordan.get<OrderBody[]>('/api/orders')).body).toHaveLength(1);
  });

  it('says a product is sold out, and counts the same product in two colors together', async () => {
    const jordan = await api.as(JORDAN);
    const soldOut = await place(jordan, { items: [{ productId: await idOf('beeswax-taper-candles'), quantity: 1 }] });
    expect(soldOut.body).toMatchObject({ fields: { items: 'Beeswax Taper Candles, pair is sold out' } });
    await products().update({ slug: 'stoneware-cup-and-saucer' }, { stock: 3 });
    const cup = await idOf('stoneware-cup-and-saucer');
    const twoColors = await place(jordan, { items: [{ productId: cup, quantity: 2, color: 'Lagoon' }, { productId: cup, quantity: 2, color: 'Sand' }] });
    expect(twoColors.status).toBe(409);
    expect(twoColors.body).toMatchObject({ fields: { items: 'Only 3 left of Stoneware Cup & Saucer' } });
  });

  it('never sells the same last units twice, when two orders arrive together', async () => {
    const press = await idOf('french-press-34-oz');
    const [first, second] = await Promise.all([
      place(await api.as(JORDAN), { items: [{ productId: press, quantity: 2 }] }),
      place(await api.as('elena.ruiz@example.com'), { items: [{ productId: press, quantity: 2 }] }),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect((await product('french-press-34-oz')).stock).toBe(1);
  });

  it('uses the price in the database, whatever the cart says', async () => {
    const teapot = await idOf('cast-iron-teapot');
    const answer = await place(await api.as(JORDAN), { items: [{ productId: teapot, quantity: 1, unitPriceCents: 1 }] });
    expect(answer.body).toMatchObject({ subtotalCents: 6200, totalCents: 7329 });
  });

  it('refuses the order when its total is no longer the one the customer saw, and stores nothing', async () => {
    const teapot = await product('cast-iron-teapot');
    const jordan = await api.as(JORDAN);
    const before = await counts();
    await products().update({ id: teapot.id }, { priceCents: 6900 });

    const answer = await place(jordan, { items: [{ productId: teapot.id, quantity: 1 }], expectedTotalCents: 7329 });
    expectContract('createOrder', answer);
    expect(answer.status).toBe(409);
    expect(answer.body).toEqual({ error: 'A price changed since you opened this page. Check the new total and place the order again.' });
    expect(await counts()).toEqual(before);
    expect((await product('cast-iron-teapot')).stock).toBe(teapot.stock);
    // With the total of today, it goes through.
    expect((await place(jordan, { items: [{ productId: teapot.id, quantity: 1 }], expectedTotalCents: 8078 })).status).toBe(201);
  });

  it('lets a one-per-customer coupon through once, when two orders of the same customer arrive together', async () => {
    const [teapot, kettle] = [await product('cast-iron-teapot'), await product('pour-over-kettle')];
    const [tab, otherTab] = [await api.as(JORDAN), await api.as(JORDAN)];
    // Both products are held for a moment, so both orders are in flight before either can be written.
    const holder = api.dataSource().createQueryRunner();
    await holder.startTransaction();
    await holder.query('select id from products where id in ($1, $2) for update', [teapot.id, kettle.id]);
    const both = Promise.all([
      place(tab, { couponCode: 'WELCOME10', items: [{ productId: teapot.id, quantity: 1 }] }),
      place(otherTab, { couponCode: 'WELCOME10', items: [{ productId: kettle.id, quantity: 1 }] }),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await holder.commitTransaction();
    await holder.release();

    expect((await both).map((answer) => answer.status).sort()).toEqual([201, 422]);
    expect(await api.dataSource().getRepository(Order).countBy({ couponCode: 'WELCOME10', user: { email: JORDAN } })).toBe(1);
  });

  it('refuses an address whose name, street or city is only spaces, each on its field', async () => {
    const before = await counts();
    const answer = await place(await api.as(JORDAN), { items: [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }], address: { ...address, name: '  ', street: ' ', city: '   ' } });
    expectContract('createOrder', answer);
    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ fields: { name: 'Enter the name of who receives the order', street: 'Enter the street address', city: 'Enter the city' } });
    expect(await counts()).toEqual(before);
  });

  it('refuses WELCOME10 for a customer who used it, and stores nothing', async () => {
    const before = await counts();
    const answer = await place(await api.as(MAYA), { couponCode: 'WELCOME10', items: [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }] });
    expectContract('createOrder', answer);
    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ fields: { couponCode: 'You have already used this coupon.' } });
    expect(await counts()).toEqual(before);
  });

  it('lets a one-per-customer coupon be used again after its only order was canceled', async () => {
    const maya = await api.as(MAYA);
    await api.dataSource().getRepository(Order).update({ couponCode: 'WELCOME10' }, { status: 'canceled' });
    const answer = await place(maya, { couponCode: 'WELCOME10', items: [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }] });
    expect(answer.status).toBe(201);
    expect(answer.body).toMatchObject({ discountCents: 620 });
  });

  it('puts a ZIP it does not deliver to on the zip field, and stores nothing', async () => {
    const before = await counts();
    const answer = await place(await api.as(JORDAN), { address: { ...address, zip: '99950' }, items: [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }] });
    expectContract('createOrder', answer);
    expect(answer.status).toBe(422);
    expect(answer.body).toEqual({
      error: 'Check the highlighted fields',
      fields: { zip: 'We don\'t deliver to ZIP code 99950 yet. Check the code or use another address.' },
    });
    expect(await counts()).toEqual(before);
  });

  it('asks to sign in without a session', async () => {
    const answer = await place(api, { items: [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }] });
    expectContract('createOrder', answer);
    expect(answer.status).toBe(401);
    expect((await api.get('/api/orders')).status).toBe(401);
    expect((await api.get('/api/orders/1')).status).toBe(401);
  });

  it('lists only the customer\'s orders, the newest first', async () => {
    const answer = await (await api.as(MAYA)).get<(OrderBody & { placedOn: string })[]>('/api/orders');
    expectContract('listOrders', answer);
    expect(answer.body.map((order) => [order.placedOn, order.status, order.totalCents])).toEqual([
      ['2026-11-27', 'processing', 18393],
      ['2026-11-03', 'delivered', 10486],
      ['2026-10-12', 'delivered', 10861],
      ['2026-09-02', 'delivered', 6473],
    ]);
    expect(answer.body.every((order) => order.customer.email === MAYA)).toBe(true);
  });

  it('answers 404 for another customer\'s order, and 200 for its owner and for the shop\'s team', async () => {
    const maya = await api.as(MAYA);
    const [newest] = (await maya.get<OrderBody[]>('/api/orders')).body;
    const own = await maya.get<OrderBody>(`/api/orders/${newest!.id}`);
    expectContract('getOrder', own);
    expect(own.body).toMatchObject({ id: newest!.id, totalCents: 18393 });

    const other = await (await api.as(JORDAN)).get(`/api/orders/${newest!.id}`);
    expectContract('getOrder', other);
    expect(other.status).toBe(404);
    expect(other.body).toEqual({ error: 'Order not found' });

    expect((await (await api.as('priya@alderandfinch.example')).get(`/api/orders/${newest!.id}`)).status).toBe(200);
    expect((await (await api.as('daniel@alderandfinch.example')).get(`/api/orders/${newest!.id}`)).status).toBe(200);
    expect((await maya.get('/api/orders/999999')).status).toBe(404);
  });

  it('shows what is left to return of a returned order: nothing', async () => {
    const maya = await api.as(MAYA);
    const returned = (await maya.get<(OrderBody & { returns: { status: string; refundCents: number }[] })[]>('/api/orders')).body.at(-1)!;
    expect(returned.returns).toMatchObject([{ status: 'approved', refundCents: 5778 }]);
    expect(returned.items.map((item) => item.returnableQuantity)).toEqual([0]);
  });
});
