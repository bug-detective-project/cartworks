import { describe, expect, it } from 'vitest';
import { Order } from '../entities/Order.ts';
import { Product } from '../entities/Product.ts';
import { ReturnRequest } from '../entities/ReturnRequest.ts';
import { useApi } from '../test/api.ts';
import type { Visitor } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';
import { RETURN_WINDOW_DAYS, refundCents, requestRefundCents, returnProblem } from '../returns.ts';

const MAYA = 'maya.thompson@example.com';
const STAFF = 'nora@alderandfinch.example';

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

  it('never promises back more than was paid for the goods, when the units go back one request at a time', async () => {
    // Two French presses at 39.50: 7900 of goods and 553 of tax. One alone is 3950 + 277 (the half cent rounds up).
    const jordan = await api.as('jordan.blake@example.com');
    const press = await api.dataSource().getRepository(Product).findOneByOrFail({ slug: 'french-press-34-oz' });
    const placed = await jordan.post<OrderBody & { subtotalCents: number; taxCents: number }>('/api/orders', {
      items: [{ productId: press.id, quantity: 2 }],
      paymentPlan: 'full',
      address: { name: 'Jordan Blake', street: '502 Merrimon Ave', city: 'Asheville', state: 'NC', zip: '28801' },
    });
    expect(placed.body).toMatchObject({ subtotalCents: 7900, taxCents: 553 });
    await api.dataSource().getRepository(Order).update({ id: placed.body.id }, { status: 'delivered', deliveredOn: '2026-11-25' });
    const line = placed.body.items[0]!;

    const first = await ask(jordan, placed.body.id, [{ orderItemId: line.id, quantity: 1 }]);
    const second = await ask(jordan, placed.body.id, [{ orderItemId: line.id, quantity: 1 }]);
    expect(first.body.refundCents).toBe(4227);
    expect(second.body.refundCents).toBe(4226);
    expect(first.body.refundCents + second.body.refundCents).toBe(7900 + 553);
  });

  it('holds the same units for one request only, when two arrive together', async () => {
    const maya = await api.as(MAYA);
    const otherTab = await api.as(MAYA);
    const { order, cups } = await deliveredCups(maya, 3);
    // The order is held for a moment, so both requests are in flight before either can write:
    // whoever checks what is left without waiting for the order would let both through.
    const holder = api.dataSource().createQueryRunner();
    await holder.startTransaction();
    await holder.query('select id from orders where id = $1 for update', [order.id]);
    const both = Promise.all([
      ask(maya, order.id, [{ orderItemId: cups.id, quantity: 2 }]),
      ask(otherTab, order.id, [{ orderItemId: cups.id, quantity: 2 }]),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await holder.commitTransaction();
    await holder.release();

    expect((await both).map((answer) => answer.status).sort()).toEqual([201, 409]);
    expect(await api.dataSource().getRepository(ReturnRequest).countBy({ orderId: order.id })).toBe(1);
  });

  it('refuses a reason that is only spaces, on its field', async () => {
    const maya = await api.as(MAYA);
    const { order, cups } = await deliveredCups(maya, 3);
    const answer = await ask(maya, order.id, [{ orderItemId: cups.id, quantity: 1 }], '   ');
    expectContract('requestReturn', answer);
    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({ fields: { reason: 'Tell us why you are returning it' } });
    expect(await api.dataSource().getRepository(ReturnRequest).countBy({ orderId: order.id })).toBe(0);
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

const cup = { unitPriceCents: 2200, quantity: 2, discountCents: 440 };
const delivered = { status: 'delivered', deliveredOn: '2026-11-03' };
const one = [{ quantity: 1, bought: 2, alreadyReturned: 0 }];

describe('the refund of a return request', () => {
  it('refunds one cup of the mocks: 2119', () => {
    expect(refundCents(cup, 1)).toBe(2119);
  });

  it('refunds both cups: price, minus the whole discount, plus tax', () => {
    expect(refundCents(cup, 2)).toBe(3960 + 277);
  });

  it('refunds an item bought without a coupon with its tax', () => {
    expect(refundCents({ unitPriceCents: 5400, quantity: 1, discountCents: 0 }, 1)).toBe(5778);
  });

  it('a request gives back the refund of its lines', () => {
    const order = { subtotalCents: 18300, discountCents: 1830, taxCents: 1153 };
    expect(requestRefundCents(order, [{ item: cup, returned: 1 }], 0)).toBe(2119);
  });

  it('a request never gives back more than is left of what was paid for the goods', () => {
    // Two presses at 39.50: 7900 + 553 of tax. Each alone is 3950 + 277, and the two requests must not add up to 8454.
    const press = { unitPriceCents: 3950, quantity: 2, discountCents: 0 };
    const order = { subtotalCents: 7900, discountCents: 0, taxCents: 553 };
    expect(requestRefundCents(order, [{ item: press, returned: 1 }], 0)).toBe(4227);
    expect(requestRefundCents(order, [{ item: press, returned: 1 }], 4227)).toBe(4226);
  });
});

describe('the rules of a return request', () => {
  it('gives 30 days from the delivery', () => {
    expect(RETURN_WINDOW_DAYS).toBe(30);
  });

  it('accepts a delivered order inside the window', () => {
    expect(returnProblem(delivered, one, '2026-11-27')).toBeUndefined();
  });

  it('refuses an order that was not delivered', () => {
    expect(returnProblem({ status: 'processing', deliveredOn: null }, one, '2026-11-27')).toBe('not_delivered');
    expect(returnProblem({ status: 'shipped', deliveredOn: null }, one, '2026-11-27')).toBe('not_delivered');
  });

  it('accepts on the 30th day and refuses on the 31st', () => {
    expect(returnProblem(delivered, one, '2026-12-03')).toBeUndefined();
    expect(returnProblem(delivered, one, '2026-12-04')).toBe('too_late');
  });

  it('refuses more than what is left to return', () => {
    expect(returnProblem(delivered, [{ quantity: 3, bought: 2, alreadyReturned: 0 }], '2026-11-27')).toBe('too_many');
    expect(returnProblem(delivered, [{ quantity: 2, bought: 2, alreadyReturned: 1 }], '2026-11-27')).toBe('too_many');
    expect(returnProblem(delivered, [{ quantity: 1, bought: 2, alreadyReturned: 1 }], '2026-11-27')).toBeUndefined();
  });

  it('refuses a return of nothing', () => {
    expect(returnProblem(delivered, [], '2026-11-27')).toBe('too_many');
    expect(returnProblem(delivered, [{ quantity: 0, bought: 2, alreadyReturned: 0 }], '2026-11-27')).toBe('too_many');
  });
});
