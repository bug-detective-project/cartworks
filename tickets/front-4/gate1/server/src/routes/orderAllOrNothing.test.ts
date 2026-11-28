import { describe, expect, it } from 'vitest';
import { Installment } from '../entities/Installment.ts';
import { Order } from '../entities/Order.ts';
import { OrderItem } from '../entities/OrderItem.ts';
import { Product } from '../entities/Product.ts';
import { useApi } from '../test/api.ts';
import type { Visitor } from '../test/api.ts';

const JORDAN = 'jordan.blake@example.com';
const address = { name: 'Jordan Blake', street: '502 Merrimon Ave', unit: null, city: 'Asheville', state: 'NC', zip: '28804' };

describe('an order is all or nothing', () => {
  const api = useApi();
  const product = (slug: string) => api.dataSource().getRepository(Product).findOneByOrFail({ slug });
  const stored = async () => ({
    orders: await api.dataSource().getRepository(Order).count(),
    items: await api.dataSource().getRepository(OrderItem).count(),
    installments: await api.dataSource().getRepository(Installment).count(),
  });
  const place = (visitor: Visitor, items: object[], paymentPlan = 'full') => visitor.post<{ error?: string; fields?: Record<string, string> }>('/api/orders', { items, paymentPlan, address });

  it('stores nothing and takes no stock when a later item of the cart has run out', async () => {
    // Two Dutch ovens are there; four French presses are not (three are left).
    const [oven, press] = [await product('enameled-dutch-oven-5-5-qt'), await product('french-press-34-oz')];
    const jordan = await api.as(JORDAN);
    const mine = (await jordan.get<unknown[]>('/api/orders')).body.length;
    const before = await stored();

    const answer = await place(jordan, [{ productId: oven.id, quantity: 2 }, { productId: press.id, quantity: 4 }], 'pay_in_4');
    expect(answer.status).toBe(409);
    expect(answer.body.fields).toEqual({ items: 'Only 3 left of French Press, 34 oz' });

    expect(await stored()).toEqual(before);
    expect((await product('enameled-dutch-oven-5-5-qt')).stock).toBe(oven.stock);
    expect((await product('french-press-34-oz')).stock).toBe(press.stock);
    expect((await jordan.get<unknown[]>('/api/orders')).body).toHaveLength(mine);
  });

  it('stores nothing when the only item is sold out', async () => {
    const candles = await product('beeswax-taper-candles');
    const before = await stored();
    expect((await place(await api.as(JORDAN), [{ productId: candles.id, quantity: 1 }])).status).toBe(409);
    expect(await stored()).toEqual(before);
  });

  it('never sells the same last units twice, when two orders arrive together', async () => {
    const press = await product('french-press-34-oz');
    const [first, second] = await Promise.all([
      place(await api.as(JORDAN), [{ productId: press.id, quantity: 2 }]),
      place(await api.as('elena.ruiz@example.com'), [{ productId: press.id, quantity: 2 }]),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect((await product('french-press-34-oz')).stock).toBe(press.stock - 2);
  });

  it('stores the order, its lines and the stock it takes together when everything is there', async () => {
    const [oven, press] = [await product('enameled-dutch-oven-5-5-qt'), await product('french-press-34-oz')];
    const before = await stored();
    expect((await place(await api.as(JORDAN), [{ productId: oven.id, quantity: 1 }, { productId: press.id, quantity: 3 }])).status).toBe(201);
    expect(await stored()).toEqual({ ...before, orders: before.orders + 1, items: before.items + 2 });
    expect((await product('enameled-dutch-oven-5-5-qt')).stock).toBe(oven.stock - 1);
    expect((await product('french-press-34-oz')).stock).toBe(0);
  });
});
