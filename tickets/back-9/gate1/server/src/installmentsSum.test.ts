import { describe, expect, it } from 'vitest';
import { Product } from './entities/Product.ts';
import { installments } from './money.ts';
import { useApi } from './test/api.ts';

const sum = (parts: { amountCents: number }[]) => parts.reduce((total, part) => total + part.amountCents, 0);

describe('the four payments of Pay in 4', () => {
  it.each([1, 2, 3, 5, 7329, 18393, 99999])('add up to a total of %i cents, to the cent', (total) => {
    const parts = installments(total, '2026-11-27');
    expect(parts).toHaveLength(4);
    expect(sum(parts)).toBe(total);
    expect(parts.every((part) => Number.isInteger(part.amountCents) && part.amountCents >= 0)).toBe(true);
  });

  it('puts the cents left over on the first payment, and makes the other three equal', () => {
    expect(installments(18393, '2026-11-27').map((part) => part.amountCents)).toEqual([4599, 4598, 4598, 4598]);
    expect(installments(1, '2026-11-27').map((part) => part.amountCents)).toEqual([1, 0, 0, 0]);
  });

  it('are four equal payments when the total divides by four', () => {
    expect(installments(20000, '2026-11-27').map((part) => part.amountCents)).toEqual([5000, 5000, 5000, 5000]);
  });
});

describe('Pay in 4 in the shop', () => {
  const api = useApi();
  const address = { name: 'Jordan Blake', street: '502 Merrimon Ave', unit: null, city: 'Asheville', state: 'NC', zip: '28804' };
  /** One teapot: 62.00 of goods, 6.95 of shipping, 4.34 of tax. 7329 does not divide by four. */
  const teapot = async () => [{ productId: (await api.dataSource().getRepository(Product).findOneByOrFail({ slug: 'cast-iron-teapot' })).id, quantity: 1 }];

  it('quotes four payments that add up to the total of the cart', async () => {
    const quote = (await api.post<{ totalCents: number; installments: { amountCents: number }[] }>('/api/cart/quote', { items: await teapot() })).body;
    expect(quote.totalCents).toBe(7329);
    expect(sum(quote.installments)).toBe(7329);
  });

  it('stores an order whose four payments add up to what the customer owes', async () => {
    const jordan = await api.as('jordan.blake@example.com');
    const order = (await jordan.post<{ totalCents: number; installments: { amountCents: number }[] }>('/api/orders', { items: await teapot(), paymentPlan: 'pay_in_4', address })).body;
    expect(order.totalCents).toBe(7329);
    expect(order.installments).toHaveLength(4);
    expect(sum(order.installments)).toBe(7329);
  });
});
