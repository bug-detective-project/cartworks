import { describe, expect, it } from 'vitest';
import { Order } from '../entities/Order.ts';
import { Product } from '../entities/Product.ts';
import { ReturnRequest } from '../entities/ReturnRequest.ts';
import { useApi } from '../test/api.ts';
import type { Visitor } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

const MAYA = 'maya.thompson@example.com';
const STAFF = 'priya@alderandfinch.example';

interface OrderBody {
  id: number;
  status: string;
  totalCents: number;
  items: { id: number; name: string; quantity: number; returnableQuantity: number }[];
  returns: { id: number; status: string }[];
}
interface ReturnBody {
  id: number;
  status: string;
  refundCents: number;
  requestedOn: string;
  decidedOn: string | null;
  items: { orderItemId: number; quantity: number }[];
}

describe('returns', () => {
  const api = useApi();
  const ordersOf = async (visitor: Visitor) => (await visitor.get<OrderBody[]>('/api/orders')).body;
  /** Maya's order of today (a Dutch oven, two cups, candles, with WELCOME10), delivered `daysAgo` days ago. */
  async function deliveredCups(maya: Visitor, daysAgo: number) {
    const order = (await ordersOf(maya)).find((candidate) => candidate.totalCents === 18393)!;
    const deliveredOn = new Date(Date.parse('2026-11-27T00:00:00Z') - daysAgo * 86_400_000).toISOString().slice(0, 10);
    await api.dataSource().getRepository(Order).update({ id: order.id }, { status: 'delivered', deliveredOn });
    return { order, cups: order.items.find((item) => item.name === 'Stoneware Cup & Saucer')! };
  }
  const ask = (visitor: Visitor, orderId: number, items: object[], reason = 'Arrived damaged') =>
    visitor.post<ReturnBody>(`/api/orders/${orderId}/returns`, { items, reason });

  it('requests the return of one cup and promises 2119', async () => {
    const maya = await api.as(MAYA);
    const { order, cups } = await deliveredCups(maya, 3);
    const answer = await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 1 }]);
    expectContract('requestReturn', answer);
    expect(answer.status).toBe(201);
    expect(answer.body).toMatchObject({
      orderId: order.id,
      status: 'requested',
      reason: 'Arrived damaged',
      refundCents: 2119,
      requestedOn: '2026-11-27',
      decidedOn: null,
      items: [{ orderItemId: cups.id, quantity: 1 }],
    });
    const after = (await maya.get<OrderBody>(`/api/orders/${order.id}`)).body;
    expect(after.returns).toMatchObject([{ id: answer.body.id, status: 'requested' }]);
    expect(after.items.find((item) => item.id === cups.id)!.returnableQuantity).toBe(1);
  });

  it('refuses an order still processing', async () => {
    const maya = await api.as(MAYA);
    const order = (await ordersOf(maya)).find((candidate) => candidate.status === 'processing')!;
    const answer = await ask(maya, order.id, [{ orderItemId: order.items[0]!.id, quantity: 1 }]);
    expectContract('requestReturn', answer);
    expect(answer.status).toBe(409);
    expect(answer.body).toEqual({ error: 'This order can be returned once it is delivered.' });
    expect(await api.dataSource().getRepository(ReturnRequest).countBy({ orderId: order.id })).toBe(0);
  });

  it('accepts on the 30th day after delivery and refuses on the 31st', async () => {
    const maya = await api.as(MAYA);
    const { order, cups } = await deliveredCups(maya, 31);
    const late = await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 1 }]);
    expect(late.status).toBe(409);
    expect(late.body).toEqual({ error: 'Returns are accepted for 30 days after delivery.' });
    await deliveredCups(maya, 30);
    expect((await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 1 }])).status).toBe(201);
  });

  it('refuses more than was bought, counting pending and approved requests', async () => {
    const maya = await api.as(MAYA);
    const { order, cups } = await deliveredCups(maya, 3);
    expect((await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 3 }])).status).toBe(409);
    expect((await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 1 }])).status).toBe(201);
    const tooMany = await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 2 }]);
    expectContract('requestReturn', tooMany);
    expect(tooMany.status).toBe(409);
    expect(tooMany.body).toEqual({ error: 'You cannot return more than you bought.' });
    // The same line twice in one request counts together.
    const twice = await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 1 }, { orderItemId: cups.id, quantity: 1 }]);
    expect(twice.status).toBe(409);
    expect((await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 1 }])).status).toBe(201);
  });

  it('counts nothing for a refused request', async () => {
    const maya = await api.as(MAYA);
    const staff = await api.as(STAFF);
    const { order, cups } = await deliveredCups(maya, 3);
    const first = await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 2 }]);
    const refused = await staff.patch<ReturnBody>(`/api/admin/returns/${first.body.id}`, { decision: 'refuse' });
    expectContract('adminDecideReturn', refused);
    expect(refused.body).toMatchObject({ status: 'refused', decidedOn: '2026-11-27' });
    expect((await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 2 }])).status).toBe(201);
  });

  it('refuses an item that is not part of the order, on the items', async () => {
    const maya = await api.as(MAYA);
    const { order } = await deliveredCups(maya, 3);
    const answer = await ask(maya, order.id, [{ orderItemId: 999999, quantity: 1 }]);
    expectContract('requestReturn', answer);
    expect(answer.status).toBe(422);
    expect(answer.body).toEqual({ error: 'Check the highlighted fields', fields: { items: 'This item is not part of the order' } });
  });

  it('answers 404 for another customer\'s order, staff included: a return is asked by who bought', async () => {
    const maya = await api.as(MAYA);
    const { order, cups } = await deliveredCups(maya, 3);
    for (const other of [await api.as('jordan.blake@example.com'), await api.as(STAFF)]) {
      const answer = await ask(other, order.id, [{ orderItemId: cups.id, quantity: 1 }]);
      expectContract('requestReturn', answer);
      expect(answer.status).toBe(404);
    }
    expect((await ask(api, order.id, [{ orderItemId: cups.id, quantity: 1 }])).status).toBe(401);
  });

  it('approving gives the stock back, shows it in the shop and marks the request', async () => {
    const maya = await api.as(MAYA);
    const staff = await api.as(STAFF);
    const { order, cups } = await deliveredCups(maya, 3);
    const before = (await api.get<{ stock: number }>('/api/products/stoneware-cup-and-saucer')).body.stock;
    const request = await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 2 }]);

    const approved = await staff.patch<ReturnBody>(`/api/admin/returns/${request.body.id}`, { decision: 'approve' });
    expectContract('adminDecideReturn', approved);
    expect(approved.body).toMatchObject({ status: 'approved', decidedOn: '2026-11-27', refundCents: 3960 + 277 });
    expect((await api.dataSource().getRepository(Product).findOneByOrFail({ slug: 'stoneware-cup-and-saucer' })).stock).toBe(before + 2);
    expect((await api.get<{ stock: number }>('/api/products/stoneware-cup-and-saucer')).body.stock).toBe(before + 2);

    const again = await staff.patch(`/api/admin/returns/${request.body.id}`, { decision: 'refuse' });
    expectContract('adminDecideReturn', again);
    expect(again.status).toBe(409);
    expect(again.body).toEqual({ error: 'This return was already decided' });
  });
});
