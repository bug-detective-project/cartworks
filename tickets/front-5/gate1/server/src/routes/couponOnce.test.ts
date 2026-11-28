import { describe, expect, it } from 'vitest';
import { Order } from '../entities/Order.ts';
import { Product } from '../entities/Product.ts';
import { useApi } from '../test/api.ts';
import type { Visitor } from '../test/api.ts';

const MAYA = 'maya.thompson@example.com';
const JORDAN = 'jordan.blake@example.com';
const address = { name: 'Jordan Blake', street: '502 Merrimon Ave', unit: null, city: 'Asheville', state: 'NC', zip: '28804' };
const USED = 'You have already used this coupon.';

interface Refusal {
  fields?: Record<string, string>;
}

/** WELCOME10 is good for one order per customer. Maya used it on the order of the sample shop; Jordan never did. */
describe('a coupon of one use per customer', () => {
  const api = useApi();
  const idOf = async (slug: string) => (await api.dataSource().getRepository(Product).findOneByOrFail({ slug })).id;
  const teapot = async () => [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }];
  const orders = () => api.dataSource().getRepository(Order).count();
  const place = async (visitor: Visitor, items: object[]) => visitor.post<Refusal>('/api/orders', { items, couponCode: 'WELCOME10', paymentPlan: 'full', address });

  it('is refused when the customer who used it checks the code', async () => {
    const answer = await (await api.as(MAYA)).post<Refusal>('/api/coupons/validate', { code: 'WELCOME10', items: await teapot() });
    expect(answer.status).toBe(422);
    expect(answer.body.fields).toEqual({ code: USED });
  });

  it('is refused when the customer who used it asks what the cart costs', async () => {
    const answer = await (await api.as(MAYA)).post<Refusal>('/api/cart/quote', { items: await teapot(), couponCode: 'WELCOME10' });
    expect(answer.status).toBe(422);
    expect(answer.body.fields).toEqual({ couponCode: USED });
  });

  it('is refused when the customer who used it places an order, and nothing is stored', async () => {
    const before = await orders();
    const answer = await place(await api.as(MAYA), await teapot());
    expect(answer.status).toBe(422);
    expect(answer.body.fields).toEqual({ couponCode: USED });
    expect(await orders()).toBe(before);
  });

  it('is accepted, in the three places, for a customer who never used it, and then refused in the three', async () => {
    const jordan = await api.as(JORDAN);
    const items = await teapot();
    expect((await jordan.post('/api/coupons/validate', { code: 'WELCOME10', items })).status).toBe(200);
    expect((await jordan.post('/api/cart/quote', { items, couponCode: 'WELCOME10' })).status).toBe(200);
    expect((await place(jordan, items)).status).toBe(201);

    expect((await jordan.post('/api/coupons/validate', { code: 'WELCOME10', items })).status).toBe(422);
    expect((await jordan.post('/api/cart/quote', { items, couponCode: 'WELCOME10' })).status).toBe(422);
    expect((await place(jordan, items)).status).toBe(422);
  });

  it('is accepted for a guest, who has no earlier order', async () => {
    expect((await api.post('/api/coupons/validate', { code: 'WELCOME10', items: await teapot() })).status).toBe(200);
    expect((await api.post('/api/cart/quote', { items: await teapot(), couponCode: 'WELCOME10' })).status).toBe(200);
  });

  it('comes back to the customer when the order that used it is canceled', async () => {
    const jordan = await api.as(JORDAN);
    const placed = await jordan.post<{ id: number }>('/api/orders', { items: await teapot(), couponCode: 'WELCOME10', paymentPlan: 'full', address });
    await api.dataSource().getRepository(Order).update({ id: placed.body.id }, { status: 'canceled' });
    expect((await jordan.post('/api/coupons/validate', { code: 'WELCOME10', items: await teapot() })).status).toBe(200);
  });
});
