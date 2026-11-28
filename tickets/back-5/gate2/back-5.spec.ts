import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, ADDRESS, fillCart, product, signIn } from '../../../support/app.ts';

interface Line {
  productId: number;
  stock: number;
}
/** What is on the shelf right now, straight from the database (a quote reads it, the product pages may be cached). */
async function shelf(request: APIRequestContext, ids: number[]): Promise<Record<number, number>> {
  const quote = (await (await request.post('/api/cart/quote', { data: { items: ids.map((productId) => ({ productId, quantity: 1 })) } })).json()) as { lines: Line[] };
  return Object.fromEntries(quote.lines.map((line) => [line.productId, line.stock]));
}
const orders = async (request: APIRequestContext) => (await (await request.get('/api/orders')).json()) as { id: number; items: unknown[] }[];

test.describe('Ticket back-5: an order is stored whole, or not at all', () => {
  test('when a later item of the cart has run out, no order is stored and no stock is taken', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    const [oven, press] = [await product(request, 'enameled-dutch-oven-5-5-qt'), await product(request, 'french-press-34-oz')];
    const before = { orders: await orders(request), shelf: await shelf(request, [oven.id, press.id]) };
    expect(before.shelf[press.id], 'the sample shop has three French presses').toBe(3);

    const answer = await request.post('/api/orders', {
      data: { items: [{ productId: oven.id, quantity: 2 }, { productId: press.id, quantity: 4 }], paymentPlan: 'pay_in_4', address: ADDRESS },
    });
    expect(answer.status()).toBe(409);
    expect(((await answer.json()) as { fields: { items: string } }).fields.items).toContain(press.name);

    const after = await orders(request);
    expect(after.map((order) => order.id), 'no new order for the customer').toEqual(before.orders.map((order) => order.id));
    expect(await shelf(request, [oven.id, press.id]), 'the shelf is as it was').toEqual(before.shelf);
  });

  test('an order whose only item is sold out stores nothing', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    const candles = await product(request, 'beeswax-taper-candles');
    const before = await orders(request);
    const answer = await request.post('/api/orders', { data: { items: [{ productId: candles.id, quantity: 1 }], paymentPlan: 'full', address: ADDRESS } });
    expect(answer.status()).toBe(409);
    expect((await orders(request)).length).toBe(before.length);
  });

  test('no order of the customer is ever left without items', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    const [cup, press] = [await product(request, 'stoneware-cup-and-saucer'), await product(request, 'french-press-34-oz')];
    await request.post('/api/orders', { data: { items: [{ productId: press.id, quantity: 9 }, { productId: cup.id, quantity: 1 }], paymentPlan: 'full', address: ADDRESS } });
    await request.post('/api/orders', { data: { items: [{ productId: cup.id, quantity: 1 }, { productId: press.id, quantity: 9 }], paymentPlan: 'full', address: ADDRESS } });
    for (const order of await orders(request)) {
      expect(order.items.length, `order ${order.id}`).toBeGreaterThan(0);
    }
  });

  test('the checkout says which item ran out and the customer has no new order', async ({ page }) => {
    await signIn(page.request, ACCOUNTS.jordan);
    const [oven, press] = [await product(page.request, 'enameled-dutch-oven-5-5-qt'), await product(page.request, 'french-press-34-oz')];
    const before = (await orders(page.request)).length;
    // The cart asks for three presses, and somebody else buys one before the order is placed.
    await fillCart(page, [{ product: oven, quantity: 1, color: 'Persimmon' }, { product: press, quantity: 3 }]);
    await page.goto('/checkout');
    await expect(page.getByRole('textbox', { name: 'Street address' })).not.toHaveValue('');
    const other = await page.context().browser()!.newContext({ baseURL: new URL(page.url()).origin });
    await signIn(other.request, ACCOUNTS.maya);
    expect((await other.request.post('/api/orders', { data: { items: [{ productId: press.id, quantity: 1 }], paymentPlan: 'full', address: ADDRESS } })).status()).toBe(201);
    await other.close();

    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByRole('alert').filter({ hasText: press.name })).toBeVisible();
    expect((await orders(page.request)).length).toBe(before);
  });

  // Last: it takes every French press that is left, which the tests above count on.
  test('an order with everything in stock is stored with its lines and takes the stock', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    const [oven, press] = [await product(request, 'enameled-dutch-oven-5-5-qt'), await product(request, 'french-press-34-oz')];
    const before = await shelf(request, [oven.id, press.id]);
    expect(before[press.id], 'some French presses are left').toBeGreaterThan(0);
    // Every press that is left: the last units are sold, and only once.
    const answer = await request.post('/api/orders', { data: { items: [{ productId: oven.id, quantity: 1 }, { productId: press.id, quantity: before[press.id]! }], paymentPlan: 'full', address: ADDRESS } });
    expect(answer.status()).toBe(201);
    expect(((await answer.json()) as { items: unknown[] }).items).toHaveLength(2);
    expect(await shelf(request, [oven.id, press.id])).toEqual({ [oven.id]: before[oven.id]! - 1, [press.id]: 0 });
  });
});
