import type { Cache } from './cache.ts';

/** How long the shop may show a product without asking the database again. */
export const PRODUCT_CACHE_SECONDS = 300;

/**
 * The cache of the catalog, in Redis. A product page is `product:<slug>` and a listing is
 * `products:<its filters>`. Whatever changes a product (its price, its stock, a new review) must
 * call `invalidate`: nothing else makes the shop forget what it showed before the five minutes end.
 */
export function productCache(cache: Cache) {
  async function read<T>(key: string, load: () => Promise<T | undefined>): Promise<T | undefined> {
    const kept = await cache.get(key);
    if (kept !== null) {
      return JSON.parse(kept) as T;
    }
    const value = await load();
    // What does not exist is not remembered: it may be created the next minute.
    if (value !== undefined) {
      await cache.setEx(key, PRODUCT_CACHE_SECONDS, JSON.stringify(value));
    }
    return value;
  }

  return {
    getProduct: <T>(slug: string, load: () => Promise<T | undefined>) => read(`product:${slug}`, load),
    getList: <T>(filters: string, load: () => Promise<T | undefined>) => read(`products:${filters}`, load),

    /** Forgets one product and every listing, since any of them may show it. */
    async invalidate(slug: string): Promise<void> {
      const keys = [`product:${slug}`, ...(await cache.keys('products:*'))];
      await cache.del(keys);
    },
  };
}

export type ProductCache = ReturnType<typeof productCache>;
