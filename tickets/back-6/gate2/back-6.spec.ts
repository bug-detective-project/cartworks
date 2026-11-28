import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, signIn } from '../../../support/app.ts';

const SLUG = 'cast-iron-teapot';
interface Shown {
  id: number;
  slug: string;
  priceCents: number;
  stock: number;
}
const page_ = async (request: APIRequestContext) => (await (await request.get(`/api/products/${SLUG}`)).json()) as Shown;
const listed = async (request: APIRequestContext, query = '') =>
  ((await (await request.get(`/api/products${query}`)).json()) as { items: Shown[] }).items.find((item) => item.slug === SLUG);

test.describe('Ticket back-6: the shop shows a product as the team just saved it', () => {
  test('a new price shows on the product at once, although the shop had read it a moment before', async ({ request, playwright, baseURL }) => {
    const before = await page_(request);
    const team = await playwright.request.newContext({ baseURL });
    await signIn(team, ACCOUNTS.staff);
    const price = before.priceCents - 300;

    expect((await team.patch(`/api/admin/products/${before.id}`, { data: { priceCents: price } })).status()).toBe(200);

    expect((await page_(request)).priceCents).toBe(price);
    await team.dispose();
  });

  test('every listing that had the product shows the new price too', async ({ request, playwright, baseURL }) => {
    const queries = ['', '?category=coffee-and-tea', '?sort=price_asc', '?q=teapot'];
    const before = (await listed(request))!;
    for (const query of queries) {
      await listed(request, query);
    }
    const team = await playwright.request.newContext({ baseURL });
    await signIn(team, ACCOUNTS.staff);
    const price = before.priceCents + 500;
    await team.patch(`/api/admin/products/${before.id}`, { data: { priceCents: price } });

    for (const query of queries) {
      expect((await listed(request, query))!.priceCents, query || 'the whole shop').toBe(price);
    }
    await team.dispose();
  });

  test('a product the team hides leaves the shop at once, and comes back when shown again', async ({ request, playwright, baseURL }) => {
    const before = await page_(request);
    await listed(request);
    const team = await playwright.request.newContext({ baseURL });
    await signIn(team, ACCOUNTS.staff);

    await team.patch(`/api/admin/products/${before.id}`, { data: { active: false } });
    expect((await request.get(`/api/products/${SLUG}`)).status()).toBe(404);
    expect(await listed(request)).toBeUndefined();

    await team.patch(`/api/admin/products/${before.id}`, { data: { active: true } });
    expect((await request.get(`/api/products/${SLUG}`)).status()).toBe(200);
    expect(await listed(request)).toBeDefined();
    await team.dispose();
  });

  test('a customer who reloads the product page after the change sees the new price', async ({ page, playwright, baseURL }) => {
    await page.goto(`/products/${SLUG}`);
    const before = await page_(page.request);
    const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
    await expect(page.getByText(dollars(before.priceCents)).first()).toBeVisible();

    const team = await playwright.request.newContext({ baseURL });
    await signIn(team, ACCOUNTS.owner);
    await team.patch(`/api/admin/products/${before.id}`, { data: { priceCents: 4990 } });
    await team.dispose();

    await page.reload();
    await expect(page.getByText('$49.90').first()).toBeVisible();
  });
});
