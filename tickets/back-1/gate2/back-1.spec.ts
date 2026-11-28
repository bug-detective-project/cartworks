import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, ADDRESS, fillCart, product, signIn } from '../../../support/app.ts';

const USED = 'You have already used this coupon.';
const CODE = 'WELCOME10';

interface Refusal {
  fields?: Record<string, string>;
}

/** One teapot, read from the shop. */
const teapot = async (request: APIRequestContext) => [{ productId: (await product(request, 'cast-iron-teapot')).id, quantity: 1 }];
const orders = async (request: APIRequestContext) => ((await (await request.get('/api/orders')).json()) as unknown[]).length;
const check = (request: APIRequestContext, items: object[]) => request.post('/api/coupons/validate', { data: { code: CODE, items } });
const quote = (request: APIRequestContext, items: object[]) => request.post('/api/cart/quote', { data: { items, couponCode: CODE } });
const place = (request: APIRequestContext, items: object[]) => request.post('/api/orders', { data: { items, couponCode: CODE, paymentPlan: 'full', address: ADDRESS } });

test.describe('Ticket back-1: a coupon of one use per customer is used once', () => {
  test('the customer who used it is refused when checking the code', async ({ request }) => {
    await signIn(request, ACCOUNTS.maya);
    const answer = await check(request, await teapot(request));
    expect(answer.status()).toBe(422);
    expect(((await answer.json()) as Refusal).fields).toEqual({ code: USED });
  });

  test('the customer who used it is refused when the cart is quoted', async ({ request }) => {
    await signIn(request, ACCOUNTS.maya);
    const answer = await quote(request, await teapot(request));
    expect(answer.status()).toBe(422);
    expect(((await answer.json()) as Refusal).fields).toEqual({ couponCode: USED });
  });

  test('the customer who used it is refused when placing an order, and no order is created', async ({ request }) => {
    await signIn(request, ACCOUNTS.maya);
    const before = await orders(request);
    const answer = await place(request, await teapot(request));
    expect(answer.status()).toBe(422);
    expect(((await answer.json()) as Refusal).fields).toEqual({ couponCode: USED });
    expect(await orders(request)).toBe(before);
  });

  test('a customer uses it on a first order, and is refused in the three places from then on', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    const items = await teapot(request);
    expect((await check(request, items)).status(), 'checking before the first use').toBe(200);
    expect((await quote(request, items)).status(), 'quoting before the first use').toBe(200);
    const first = await place(request, items);
    expect(first.status(), 'the first order with the coupon').toBe(201);
    expect(((await first.json()) as { couponCode: string; discountCents: number }).couponCode).toBe(CODE);

    expect((await check(request, items)).status(), 'checking after the first use').toBe(422);
    expect((await quote(request, items)).status(), 'quoting after the first use').toBe(422);
    expect((await place(request, items)).status(), 'a second order with the coupon').toBe(422);
  });

  test('a guest, who has no order yet, may still check and quote with the coupon', async ({ request }) => {
    expect((await check(request, await teapot(request))).status()).toBe(200);
    expect((await quote(request, await teapot(request))).status()).toBe(200);
  });

  test('the cart page tells the customer who used it why the coupon is refused', async ({ page }) => {
    await signIn(page.request, ACCOUNTS.maya);
    await fillCart(page, [{ product: await product(page.request, 'cast-iron-teapot'), quantity: 1 }]);
    await page.goto('/cart');
    const summary = page.getByRole('complementary', { name: 'Order summary' });
    await summary.getByRole('textbox', { name: 'Coupon code' }).fill(CODE);
    await summary.getByRole('button', { name: 'Apply' }).click();
    await expect(summary.getByRole('alert')).toHaveText(USED);
  });
});
