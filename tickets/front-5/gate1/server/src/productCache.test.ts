import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createCache } from './cache.ts';
import type { Cache } from './cache.ts';
import { redisUrl } from './config.ts';
import { PRODUCT_CACHE_SECONDS, productCache } from './productCache.ts';

describe('the product cache', () => {
  let cache: Cache;
  beforeAll(async () => {
    cache = await createCache(redisUrl(), 1);
  });
  beforeEach(() => cache.flushDb());
  afterAll(() => cache.close());

  /** A loader that counts how many times the database was asked. */
  const counting = <T>(value: T) => {
    const loader = Object.assign(
      async () => {
        loader.calls += 1;
        return value;
      },
      { calls: 0 },
    );
    return loader;
  };

  it('serves the second read from Redis', async () => {
    const products = productCache(cache);
    const load = counting({ slug: 'cast-iron-teapot', priceCents: 6200 });
    expect(await products.getProduct('cast-iron-teapot', load)).toEqual({ slug: 'cast-iron-teapot', priceCents: 6200 });
    expect(await products.getProduct('cast-iron-teapot', load)).toEqual({ slug: 'cast-iron-teapot', priceCents: 6200 });
    expect(load.calls).toBe(1);
  });

  it('keeps each product and each list apart', async () => {
    const products = productCache(cache);
    expect(await products.getProduct('a', counting('A'))).toBe('A');
    expect(await products.getProduct('b', counting('B'))).toBe('B');
    expect(await products.getList('cookware||featured', counting(['A']))).toEqual(['A']);
    expect(await products.getList('||featured', counting(['A', 'B']))).toEqual(['A', 'B']);
  });

  it('does not remember a product that does not exist', async () => {
    const products = productCache(cache);
    const missing = counting(undefined);
    expect(await products.getProduct('nothing', missing)).toBeUndefined();
    expect(await products.getProduct('nothing', missing)).toBeUndefined();
    expect(missing.calls).toBe(2);
  });

  it('loads again after invalidate', async () => {
    const products = productCache(cache);
    const load = counting('teapot');
    await products.getProduct('cast-iron-teapot', load);
    await products.invalidate('cast-iron-teapot');
    await products.getProduct('cast-iron-teapot', load);
    expect(load.calls).toBe(2);
  });

  it('invalidating one product also drops every list, and leaves the other products and the sessions', async () => {
    const products = productCache(cache);
    await products.getProduct('a', counting('A'));
    await products.getProduct('b', counting('B'));
    await products.getList('||featured', counting(['A', 'B']));
    await products.getList('cookware||price_asc', counting(['A']));
    await cache.set('session:abc', '{}');

    await products.invalidate('a');
    expect((await cache.keys('*')).sort()).toEqual(['product:b', 'session:abc']);
  });

  it('sets a 300 second expiry', async () => {
    expect(PRODUCT_CACHE_SECONDS).toBe(300);
    const products = productCache(cache);
    await products.getProduct('a', counting('A'));
    await products.getList('||featured', counting(['A']));
    for (const key of ['product:a', 'products:||featured']) {
      const seconds = await cache.ttl(key);
      expect(seconds).toBeGreaterThan(290);
      expect(seconds).toBeLessThanOrEqual(300);
    }
  });
});
