import { describe, expect, it } from 'vitest';
import { Product } from '../entities/Product.ts';
import { useApi } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

interface Summary {
  slug: string;
  name: string;
  priceCents: number;
  stock: number;
  category: string;
  ratingAverage: number | null;
  ratingCount: number;
}

describe('the catalog', () => {
  const api = useApi();
  const list = async (query = '') => (await api.get<{ items: Summary[] }>(`/api/products${query}`)).body.items;

  it('lists the departments in the order of the header', async () => {
    const answer = await api.get<{ name: string; slug: string }[]>('/api/categories');
    expectContract('listCategories', answer);
    expect(answer.body.map((category) => category.slug)).toEqual(['cookware', 'tableware', 'coffee-and-tea', 'home']);
  });

  it('lists the 24 active products, featured order first', async () => {
    const answer = await api.get<{ items: Summary[] }>('/api/products');
    expectContract('listProducts', answer);
    expect(answer.body.items).toHaveLength(24);
    expect(answer.body.items[0]).toMatchObject({
      slug: 'enameled-dutch-oven-5-5-qt',
      name: 'Enameled Dutch Oven, 5.5 qt',
      priceCents: 12900,
      category: 'cookware',
      image: '/images/enameled-dutch-oven-5-5-qt-1.jpg',
      badge: 'Best seller',
      colors: ['Persimmon', 'Juniper', 'Oat'],
      ratingAverage: 4.7,
      ratingCount: 3,
    });
  });

  it('filters by category and by text', async () => {
    expect(await list('?category=coffee-and-tea')).toHaveLength(6);
    expect((await list('?category=coffee-and-tea')).every((product) => product.category === 'coffee-and-tea')).toBe(true);
    expect((await list('?q=cast iron')).map((product) => product.slug)).toEqual(['cast-iron-skillet-10-in', 'cast-iron-teapot']);
    expect((await list('?q=CAST&category=cookware')).map((product) => product.slug)).toEqual(['cast-iron-skillet-10-in']);
    expect(await list('?q=100%25')).toEqual([]);
    expect(await list('?category=garden')).toEqual([]);
  });

  it('sorts by price both ways and by rating', async () => {
    const up = (await list('?sort=price_asc')).map((product) => product.priceCents);
    expect(up).toEqual([...up].sort((a, b) => a - b));
    const down = (await list('?sort=price_desc')).map((product) => product.priceCents);
    expect(down).toEqual([...down].sort((a, b) => b - a));
    const rated = (await list('?sort=top_rated')).map((product) => product.ratingAverage ?? 0);
    expect(rated).toEqual([...rated].sort((a, b) => b - a));
  });

  it('refuses a sort order the contract does not have', async () => {
    const answer = await api.get('/api/products?sort=cheapest');
    expectContract('listProducts', answer);
    expect(answer.status).toBe(422);
  });

  it('shows one product with its photos and what is left', async () => {
    const answer = await api.get('/api/products/french-press-34-oz');
    expectContract('getProduct', answer);
    expect(answer.body).toMatchObject({ name: 'French Press, 34 oz', stock: 3, images: ['/images/french-press-34-oz-1.jpg'] });
    expect((await api.get<{ images: string[] }>('/api/products/wool-throw-blanket')).body.images).toHaveLength(3);
  });

  it('answers 404 for an unknown slug', async () => {
    const answer = await api.get('/api/products/flying-carpet');
    expectContract('getProduct', answer);
    expect(answer.status).toBe(404);
    expect(answer.body).toEqual({ error: 'Product not found' });
  });

  it('does not list an inactive product, and does not show it either', async () => {
    await api.dataSource().getRepository(Product).update({ slug: 'glass-bud-vase' }, { active: false });
    expect(await list()).toHaveLength(23);
    expect((await api.get('/api/products/glass-bud-vase')).status).toBe(404);
  });

  it('answers a second read from the cache: a change made behind its back does not show', async () => {
    const first = (await api.get<Summary>('/api/products/cast-iron-teapot')).body;
    await list();
    // Straight in the database, the way no part of the server does it.
    await api.dataSource().getRepository(Product).update({ slug: 'cast-iron-teapot' }, { priceCents: 100 });
    expect((await api.get<Summary>('/api/products/cast-iron-teapot')).body.priceCents).toBe(first.priceCents);
    expect((await list()).find((product) => product.slug === 'cast-iron-teapot')!.priceCents).toBe(first.priceCents);
    expect((await api.cache().keys('product*')).sort()).toEqual(['product:cast-iron-teapot', 'products:||featured']);
  });
});
