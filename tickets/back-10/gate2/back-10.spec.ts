import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, ADDRESS, TODAY, product, signIn } from '../../../support/app.ts';
import { contractProblems } from '../../../support/contract.ts';

/**
 * The sample shop on 2026-11-27. Maya: a blanket delivered 20 days ago, a teapot and a French
 * press delivered 41 days ago, and the order of today (not delivered, with the coupon WELCOME10).
 * Marcus: a chef's knife delivered 12 days ago. Hannah: a Dutch oven delivered 4 days ago, with a
 * return already asked for. Jordan: dinner plates on their way. The tests share one database and
 * run in this order.
 */
const MARCUS = 'marcus.osei@example.com';
const HANNAH = 'hannah.lee@example.com';

interface Item {
  id: number;
  productId: number;
  name: string;
  quantity: number;
  returnableQuantity: number;
}
interface Return {
  id: number;
  orderId: number;
  status: string;
  reason: string;
  refundCents: number;
  requestedOn: string;
  decidedOn: string | null;
  items: { orderItemId: number; quantity: number }[];
}
interface Order {
  id: number;
  status: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  items: Item[];
  returns: Return[];
}

type Requests = { newContext(options: { baseURL?: string }): Promise<APIRequestContext> };

/** The API as one signed-in account sees it. */
async function sessionOf(requests: Requests, baseURL: string | undefined, email: string): Promise<APIRequestContext> {
  const session = await requests.newContext({ baseURL });
  await signIn(session, email);
  return session;
}

/** The order of the signed-in customer that has a product with this name. */
async function orderWith(customer: APIRequestContext, name: string): Promise<{ order: Order; item: Item }> {
  const orders = (await (await customer.get('/api/orders')).json()) as Order[];
  const order = orders.find((candidate) => candidate.items.some((item) => item.name === name));
  expect(order, `an order with ${name}`).toBeDefined();
  return { order: order!, item: order!.items.find((item) => item.name === name)! };
}

const ask = (customer: APIRequestContext, orderId: number, items: { orderItemId: number; quantity: number }[], reason = 'Changed my mind') =>
  customer.post(`/api/orders/${orderId}/returns`, { data: { items, reason } });

const returnsOf = async (customer: APIRequestContext, orderId: number) => ((await (await customer.get(`/api/orders/${orderId}`)).json()) as Order).returns;

/** The team marks an order as delivered, today. */
async function deliver(staff: APIRequestContext, orderId: number): Promise<void> {
  expect((await staff.patch(`/api/admin/orders/${orderId}`, { data: { status: 'delivered' } })).status(), 'the team delivers the order').toBe(200);
}

test.describe('Ticket back-10: a customer asks to return items of an order', () => {
  test('a delivered order inside the 30 days: the request is created as the contract describes', async ({ playwright, baseURL }) => {
    const maya = await sessionOf(playwright.request, baseURL, ACCOUNTS.maya);
    const { order, item } = await orderWith(maya, 'Wool Throw Blanket');

    const answer = await ask(maya, order.id, [{ orderItemId: item.id, quantity: 1 }], 'Not what I expected');
    expect(answer.status()).toBe(201);
    const request = (await answer.json()) as Return;
    expect(contractProblems('requestReturn', 201, request)).toEqual([]);
    expect(request).toMatchObject({ orderId: order.id, status: 'requested', reason: 'Not what I expected', requestedOn: TODAY, decidedOn: null, items: [{ orderItemId: item.id, quantity: 1 }] });
    // The only item of an order without a coupon: its price and the tax paid on it. The shipping stays.
    expect(request.refundCents).toBe(order.subtotalCents + order.taxCents);

    // The order shows the request, and the blanket is no longer free to return.
    const after = (await (await maya.get(`/api/orders/${order.id}`)).json()) as Order;
    expect(after.returns.map((candidate) => [candidate.id, candidate.status])).toEqual([[request.id, 'requested']]);
    expect(after.items[0]!.returnableQuantity).toBe(0);
    await maya.dispose();
  });

  test('the shop\'s team approves the request, and the blanket is back on the shelf', async ({ playwright, baseURL, request }) => {
    const maya = await sessionOf(playwright.request, baseURL, ACCOUNTS.maya);
    const { order } = await orderWith(maya, 'Wool Throw Blanket');
    const [asked] = await returnsOf(maya, order.id);
    expect(asked, 'the request of the first test').toBeDefined();
    const before = (await product(request, 'wool-throw-blanket')).stock;

    const staff = await sessionOf(playwright.request, baseURL, ACCOUNTS.staff);
    const decided = await staff.patch(`/api/admin/returns/${asked!.id}`, { data: { decision: 'approve' } });
    expect(decided.status()).toBe(200);
    expect((await decided.json()) as Return).toMatchObject({ status: 'approved', decidedOn: TODAY, items: asked!.items });
    expect((await product(request, 'wool-throw-blanket')).stock).toBe(before + 1);
    await maya.dispose();
    await staff.dispose();
  });

  test('an order that was not delivered yet is refused with 409, and nothing is created', async ({ playwright, baseURL }) => {
    const jordan = await sessionOf(playwright.request, baseURL, ACCOUNTS.jordan);
    const onTheWay = await orderWith(jordan, 'Dinner Plates, set of 4');
    expect((await ask(jordan, onTheWay.order.id, [{ orderItemId: onTheWay.item.id, quantity: 1 }])).status()).toBe(409);
    expect(await returnsOf(jordan, onTheWay.order.id)).toEqual([]);

    const maya = await sessionOf(playwright.request, baseURL, ACCOUNTS.maya);
    const today = await orderWith(maya, 'Stoneware Cup & Saucer');
    const answer = await ask(maya, today.order.id, [{ orderItemId: today.item.id, quantity: 1 }]);
    expect(answer.status()).toBe(409);
    expect(contractProblems('requestReturn', 409, await answer.json())).toEqual([]);
    expect(await returnsOf(maya, today.order.id)).toEqual([]);
    await jordan.dispose();
    await maya.dispose();
  });

  test('more than 30 days after the delivery is refused with 409', async ({ playwright, baseURL }) => {
    const maya = await sessionOf(playwright.request, baseURL, ACCOUNTS.maya);
    const { order, item } = await orderWith(maya, 'Cast Iron Teapot');
    const answer = await ask(maya, order.id, [{ orderItemId: item.id, quantity: 1 }]);
    expect(answer.status()).toBe(409);
    expect(((await answer.json()) as { error: string }).error).toMatch(/30.?days?/i);
    expect(await returnsOf(maya, order.id)).toEqual([]);
    await maya.dispose();
  });

  test('only who bought asks: for another customer, and for the team, the order is not there (404)', async ({ playwright, baseURL }) => {
    const marcus = await sessionOf(playwright.request, baseURL, MARCUS);
    const { order, item } = await orderWith(marcus, 'Chef\'s Knife, 8 in');
    for (const email of [ACCOUNTS.jordan, ACCOUNTS.staff]) {
      const other = await sessionOf(playwright.request, baseURL, email);
      expect((await ask(other, order.id, [{ orderItemId: item.id, quantity: 1 }])).status(), email).toBe(404);
      await other.dispose();
    }
    expect((await ask(marcus, 999999, [{ orderItemId: item.id, quantity: 1 }])).status(), 'an order nobody has').toBe(404);
    expect(await returnsOf(marcus, order.id)).toEqual([]);
    await marcus.dispose();
  });

  test('a guest is asked to sign in (401)', async ({ request }) => {
    expect((await ask(request, 1, [{ orderItemId: 1, quantity: 1 }])).status()).toBe(401);
  });

  test('more units than were bought are refused, however the request writes them', async ({ playwright, baseURL }) => {
    const marcus = await sessionOf(playwright.request, baseURL, MARCUS);
    const { order, item } = await orderWith(marcus, 'Chef\'s Knife, 8 in');
    expect(item.quantity).toBe(1);
    // Two of a line that has one; and the same line twice, one unit each.
    for (const items of [[{ orderItemId: item.id, quantity: 2 }], [{ orderItemId: item.id, quantity: 1 }, { orderItemId: item.id, quantity: 1 }]]) {
      expect([409, 422], JSON.stringify(items)).toContain((await ask(marcus, order.id, items)).status());
    }
    expect(await returnsOf(marcus, order.id)).toEqual([]);
    await marcus.dispose();
  });

  test('an item of another order is refused', async ({ playwright, baseURL }) => {
    const marcus = await sessionOf(playwright.request, baseURL, MARCUS);
    const { order } = await orderWith(marcus, 'Chef\'s Knife, 8 in');
    const maya = await sessionOf(playwright.request, baseURL, ACCOUNTS.maya);
    const hers = await orderWith(maya, 'Cast Iron Teapot');
    expect([404, 409, 422]).toContain((await ask(marcus, order.id, [{ orderItemId: hers.item.id, quantity: 1 }])).status());
    expect(await returnsOf(marcus, order.id)).toEqual([]);
    await marcus.dispose();
    await maya.dispose();
  });

  test('units a pending request already holds cannot be asked for again; a refused request frees them', async ({ playwright, baseURL }) => {
    const hannah = await sessionOf(playwright.request, baseURL, HANNAH);
    const { order, item } = await orderWith(hannah, 'Enameled Dutch Oven, 5.5 qt');
    const [pending] = order.returns;
    expect(pending?.status, 'the request of the sample shop').toBe('requested');
    expect(item.returnableQuantity).toBe(0);

    expect([409, 422]).toContain((await ask(hannah, order.id, [{ orderItemId: item.id, quantity: 1 }])).status());
    expect(await returnsOf(hannah, order.id)).toHaveLength(1);

    const staff = await sessionOf(playwright.request, baseURL, ACCOUNTS.staff);
    expect((await staff.patch(`/api/admin/returns/${pending!.id}`, { data: { decision: 'refuse' } })).status()).toBe(200);
    // The order says the Dutch oven is free to return again, and the request agrees.
    const again = await ask(hannah, order.id, [{ orderItemId: item.id, quantity: 1 }]);
    expect(again.status()).toBe(201);
    expect((await returnsOf(hannah, order.id)).map((candidate) => candidate.status).sort()).toEqual(['refused', 'requested']);
    await hannah.dispose();
    await staff.dispose();
  });

  test('an order paid with a coupon gives back what was paid: 21.19 for one of the two cups', async ({ playwright, baseURL }) => {
    const maya = await sessionOf(playwright.request, baseURL, ACCOUNTS.maya);
    const { order, item } = await orderWith(maya, 'Stoneware Cup & Saucer');
    expect(order.discountCents, 'the order of the sample shop with WELCOME10').toBeGreaterThan(0);
    const staff = await sessionOf(playwright.request, baseURL, ACCOUNTS.staff);
    await deliver(staff, order.id);

    // A cup of 22.00 that carried 2.20 of the coupon: 19.80, and 1.39 of tax on it.
    const answer = await ask(maya, order.id, [{ orderItemId: item.id, quantity: 1 }], 'Arrived damaged');
    expect(answer.status()).toBe(201);
    expect(((await answer.json()) as Return).refundCents).toBe(2119);
    const after = (await (await maya.get(`/api/orders/${order.id}`)).json()) as Order;
    expect(after.items.find((candidate) => candidate.id === item.id)!.returnableQuantity).toBe(1);
    await maya.dispose();
    await staff.dispose();
  });

  test('units sent back one request at a time never add up to more than was paid for the goods', async ({ playwright, baseURL }) => {
    const jordan = await sessionOf(playwright.request, baseURL, ACCOUNTS.jordan);
    const press = await product(jordan, 'french-press-34-oz');
    const placed = await jordan.post('/api/orders', { data: { items: [{ productId: press.id, quantity: 2 }], paymentPlan: 'full', address: ADDRESS } });
    expect(placed.status()).toBe(201);
    const order = (await placed.json()) as Order;
    const staff = await sessionOf(playwright.request, baseURL, ACCOUNTS.staff);
    await deliver(staff, order.id);

    const line = order.items[0]!;
    const refunds: number[] = [];
    for (let unit = 0; unit < 2; unit += 1) {
      const answer = await ask(jordan, order.id, [{ orderItemId: line.id, quantity: 1 }]);
      expect(answer.status(), `the request of unit ${unit + 1}`).toBe(201);
      refunds.push(((await answer.json()) as Return).refundCents);
    }
    // Two presses of 39.50: 79.00 and 5.53 of tax. Each alone is 39.50 + 2.77 (half a cent of tax
    // rounds up), and twice that would be one cent more than the customer paid.
    expect(refunds).toEqual([4227, 4226]);
    expect(refunds[0]! + refunds[1]!).toBe(order.subtotalCents + order.taxCents);
    // Nothing is left to send back.
    expect([409, 422]).toContain((await ask(jordan, order.id, [{ orderItemId: line.id, quantity: 1 }])).status());
    await jordan.dispose();
    await staff.dispose();
  });

  test('on the order page, Request a return shows the request with its refund', async ({ page }) => {
    await signIn(page.request, MARCUS);
    const { order } = await orderWith(page.request, 'Chef\'s Knife, 8 in');
    await page.goto(`/orders/${order.id}`);
    await page.getByRole('button', { name: 'Request a return' }).click();
    const dialog = page.getByRole('dialog', { name: 'Request a return' });
    await dialog.getByRole('checkbox', { name: /Chef's Knife/ }).check();
    await dialog.getByRole('button', { name: 'Request return' }).click();

    const refund = ((order.subtotalCents + order.taxCents) / 100).toFixed(2);
    await expect(page.getByRole('region', { name: 'Returns' })).toContainText(`Refund of $${refund}`);
    await expect(page.getByRole('button', { name: 'Request a return' })).toBeHidden();
  });
});
