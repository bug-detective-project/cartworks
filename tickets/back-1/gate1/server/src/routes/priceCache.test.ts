import { describe, expect, it } from 'vitest';
import { useApi } from '../test/api.ts';

const STAFF = 'nora@alderandfinch.example';

interface Shown {
  id: number;
  slug: string;
  priceCents: number;
  stock: number;
}

/** The shop keeps product pages and listings in its cache for five minutes. A change by the team must not wait for them. */
describe('what the shop shows after the team changes a product', () => {
  const api = useApi();
  const page = async (slug: string) => (await api.get<Shown>(`/api/products/${slug}`)).body;
  const listed = async (slug: string, query = '') => (await api.get<{ items: Shown[] }>(`/api/products${query}`)).body.items.find((product) => product.slug === slug);

  it('shows the new price on the product page at once, although the page was in the cache', async () => {
    const staff = await api.as(STAFF);
    const before = await page('cast-iron-teapot');
    expect(before.priceCents).toBe(6200);

    expect((await staff.patch(`/api/admin/products/${before.id}`, { priceCents: 5900 })).status).toBe(200);
    expect((await page('cast-iron-teapot')).priceCents).toBe(5900);
  });

  it('shows the new price in every listing that was in the cache', async () => {
    const staff = await api.as(STAFF);
    const before = (await listed('cast-iron-teapot'))!;
    await listed('cast-iron-teapot', '?category=coffee-and-tea');
    await listed('cast-iron-teapot', '?sort=price_asc');

    await staff.patch(`/api/admin/products/${before.id}`, { priceCents: 5900 });
    for (const query of ['', '?category=coffee-and-tea', '?sort=price_asc']) {
      expect((await listed('cast-iron-teapot', query))!.priceCents, query || 'the whole shop').toBe(5900);
    }
  });

  it('shows the new stock too, and stops showing a product the team hid', async () => {
    const staff = await api.as(STAFF);
    const before = await page('cast-iron-teapot');
    await listed('cast-iron-teapot');

    await staff.patch(`/api/admin/products/${before.id}`, { stock: 2 });
    expect((await page('cast-iron-teapot')).stock).toBe(2);

    await staff.patch(`/api/admin/products/${before.id}`, { active: false });
    expect((await api.get('/api/products/cast-iron-teapot')).status).toBe(404);
    expect(await listed('cast-iron-teapot')).toBeUndefined();
  });

  it('answers the team with the product as it was saved', async () => {
    const staff = await api.as(STAFF);
    const before = await page('cast-iron-teapot');
    const answer = await staff.patch<Shown>(`/api/admin/products/${before.id}`, { priceCents: 5900 });
    expect(answer.body).toMatchObject({ slug: 'cast-iron-teapot', priceCents: 5900 });
  });
});
