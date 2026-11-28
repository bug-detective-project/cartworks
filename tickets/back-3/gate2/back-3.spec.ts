import { expect, test } from '@playwright/test';
import type { APIRequestContext, Browser } from '@playwright/test';
import { ACCOUNTS, signIn } from '../../../support/app.ts';

interface Order {
  id: number;
  number: string;
  customer: { email: string };
}

/** The API as one signed-in account sees it. */
async function sessionOf(browser: Browser, baseURL: string | undefined, email: string): Promise<APIRequestContext> {
  const context = await browser.newContext({ baseURL });
  await signIn(context.request, email);
  return context.request;
}
const ordersOf = async (request: APIRequestContext) => (await (await request.get('/api/orders')).json()) as Order[];

test.describe('Ticket back-3: an order is shown to its customer and to the shop\'s team, and to nobody else', () => {
  test('a customer who asks for the orders of another gets 404 for every one of them', async ({ browser, baseURL }) => {
    const maya = await sessionOf(browser, baseURL, ACCOUNTS.maya);
    const jordan = await sessionOf(browser, baseURL, ACCOUNTS.jordan);
    const hers = await ordersOf(maya);
    expect(hers.length).toBeGreaterThan(1);

    for (const order of hers) {
      const answer = await jordan.get(`/api/orders/${order.id}`);
      expect(answer.status(), `order ${order.number}`).toBe(404);
      // The same answer as for a number nobody has: it does not tell the order exists.
      expect(await answer.json()).toEqual({ error: 'Order not found' });
    }
    expect((await jordan.get('/api/orders/999999')).status()).toBe(404);
  });

  test('the customer still opens their own orders', async ({ browser, baseURL }) => {
    const maya = await sessionOf(browser, baseURL, ACCOUNTS.maya);
    for (const order of await ordersOf(maya)) {
      const answer = await maya.get(`/api/orders/${order.id}`);
      expect(answer.status()).toBe(200);
      expect(((await answer.json()) as Order).customer.email).toBe(ACCOUNTS.maya);
    }
  });

  test('the shop\'s team, staff and owner, still opens any order', async ({ browser, baseURL }) => {
    const [order] = await ordersOf(await sessionOf(browser, baseURL, ACCOUNTS.maya));
    for (const email of [ACCOUNTS.staff, ACCOUNTS.owner]) {
      const answer = await (await sessionOf(browser, baseURL, email)).get(`/api/orders/${order!.id}`);
      expect(answer.status(), email).toBe(200);
    }
  });

  test('without a session, an order still asks to sign in', async ({ browser, baseURL, request }) => {
    const [order] = await ordersOf(await sessionOf(browser, baseURL, ACCOUNTS.maya));
    expect((await request.get(`/api/orders/${order!.id}`)).status()).toBe(401);
  });

  test('the page of another customer\'s order says Order not found', async ({ browser, baseURL, page }) => {
    const [order] = await ordersOf(await sessionOf(browser, baseURL, ACCOUNTS.maya));
    await signIn(page.request, ACCOUNTS.jordan);
    await page.goto(`/orders/${order!.id}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Order not found' })).toBeVisible();
    await expect(page.getByText(order!.number)).toHaveCount(0);
  });
});
