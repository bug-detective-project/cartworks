import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, ADDRESS, fillCart, product, signIn } from '../../../support/app.ts';

interface Priced {
  totalCents: number;
  installments: { sequence: number; amountCents: number; dueOn: string }[];
}

const sum = (parts: { amountCents: number }[]) => parts.reduce((total, part) => total + part.amountCents, 0);
const cents = (text: string) => Math.round(Number(text.replace(/[^0-9.]/g, '')) * 100);
/** The amount written in a piece of the screen ("Dec 11 $18.32" is 1832). */
const money = (text: string) => cents(text.match(/\$[\d,]+\.\d{2}/)?.[0] ?? '');
/** Carts whose totals do not divide by four, read from the shop: one teapot; one teapot and one mug. */
const carts = async (request: APIRequestContext) => {
  const [teapot, mug] = [await product(request, 'cast-iron-teapot'), await product(request, 'stoneware-mug')];
  return [[{ productId: teapot.id, quantity: 1 }], [{ productId: teapot.id, quantity: 1 }, { productId: mug.id, quantity: 1 }], [{ productId: mug.id, quantity: 3 }]];
};

test.describe('Ticket back-2: the four payments of Pay in 4 add up to the total', () => {
  test('a quote gives four payments that add up to its total, to the cent', async ({ request }) => {
    let odd = 0;
    for (const items of await carts(request)) {
      const quote = (await (await request.post('/api/cart/quote', { data: { items } })).json()) as Priced;
      expect(quote.installments).toHaveLength(4);
      expect(sum(quote.installments), `the payments of a total of ${quote.totalCents}`).toBe(quote.totalCents);
      odd += quote.totalCents % 4 === 0 ? 0 : 1;
    }
    expect(odd, 'at least one of the totals does not divide by four').toBeGreaterThan(0);
  });

  test('the cents left over go on the first payment, and the other three are equal', async ({ request }) => {
    for (const items of await carts(request)) {
      const { totalCents, installments } = (await (await request.post('/api/cart/quote', { data: { items } })).json()) as Priced;
      const [first, ...rest] = installments.map((part) => part.amountCents);
      expect(new Set(rest).size, 'the last three payments are equal').toBe(1);
      expect(rest[0]).toBe(Math.floor(totalCents / 4));
      expect(first).toBe(totalCents - 3 * rest[0]!);
    }
  });

  test('an order paid in four stores payments that add up to what the customer owes', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    const [items] = await carts(request);
    const placed = await request.post('/api/orders', { data: { items, paymentPlan: 'pay_in_4', address: ADDRESS } });
    expect(placed.status()).toBe(201);
    const order = (await placed.json()) as Priced & { id: number };
    expect(order.totalCents % 4, 'the total of one teapot does not divide by four').not.toBe(0);
    expect(sum(order.installments)).toBe(order.totalCents);

    const again = (await (await request.get(`/api/orders/${order.id}`)).json()) as Priced;
    expect(sum(again.installments)).toBe(order.totalCents);
  });

  test('the checkout shows a schedule that adds up to the total on the screen', async ({ page }) => {
    await signIn(page.request, ACCOUNTS.jordan);
    await fillCart(page, [{ product: await product(page.request, 'cast-iron-teapot'), quantity: 1 }]);
    await page.goto('/checkout');
    await page.getByRole('radio', { name: /Pay in 4/ }).check();

    const schedule = page.getByRole('list', { name: 'Pay in 4 schedule' }).getByRole('listitem');
    await expect(schedule).toHaveCount(4);
    const amounts = (await schedule.allInnerTexts()).map(money);
    const summary = await page.getByRole('complementary', { name: 'Order summary' }).innerText();
    const total = money(summary.match(/\bTotal\b[^$]*\$[\d,]+\.\d{2}/)?.[0] ?? '');
    expect(total).toBeGreaterThan(0);
    expect(amounts.reduce((a, b) => a + b, 0)).toBe(total);
  });
});
