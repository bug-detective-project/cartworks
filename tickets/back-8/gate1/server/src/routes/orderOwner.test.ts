import { describe, expect, it } from 'vitest';
import { useApi } from '../test/api.ts';

const MAYA = 'maya.thompson@example.com';
const JORDAN = 'jordan.blake@example.com';

interface OrderBody {
  id: number;
  number: string;
  customer: { email: string };
}

describe('who may open an order', () => {
  const api = useApi();
  const ordersOf = async (email: string) => (await (await api.as(email)).get<OrderBody[]>('/api/orders')).body;

  it('shows a customer their own order', async () => {
    const [mine] = await ordersOf(MAYA);
    const answer = await (await api.as(MAYA)).get<OrderBody>(`/api/orders/${mine!.id}`);
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ id: mine!.id, customer: { email: MAYA } });
  });

  it('answers 404 to a customer who asks for the order of another, by any of its numbers', async () => {
    const jordan = await api.as(JORDAN);
    for (const order of await ordersOf(MAYA)) {
      const answer = await jordan.get<{ error: string }>(`/api/orders/${order.id}`);
      expect(answer.status, order.number).toBe(404);
      // The answer is the one of an order that does not exist: it does not tell the number is taken.
      expect(answer.body).toEqual({ error: 'Order not found' });
    }
  });

  it('answers the same 404 for an order that does not exist', async () => {
    const answer = await (await api.as(JORDAN)).get('/api/orders/999999');
    expect(answer.status).toBe(404);
    expect(answer.body).toEqual({ error: 'Order not found' });
  });

  it('shows any order to the shop\'s team, staff and owner', async () => {
    const [order] = await ordersOf(MAYA);
    for (const email of ['nora@alderandfinch.example', 'daniel@alderandfinch.example']) {
      const answer = await (await api.as(email)).get<OrderBody>(`/api/orders/${order!.id}`);
      expect(answer.status, email).toBe(200);
      expect(answer.body.customer.email).toBe(MAYA);
    }
  });

  it('lists to a customer only their own orders', async () => {
    const mine = await ordersOf(JORDAN);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((order) => order.customer.email === JORDAN)).toBe(true);
  });
});
