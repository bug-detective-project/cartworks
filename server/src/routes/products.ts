import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { NO_RATING, activeProduct, categorySlugs, ratings } from '../catalog.ts';
import { Category } from '../entities/Category.ts';
import { Product } from '../entities/Product.ts';
import { NotFoundError } from '../errors.ts';
import type { ProductCache } from '../productCache.ts';
import { productSummaryView, productView } from '../views.ts';

type Summary = ReturnType<typeof productSummaryView>;
type Sort = 'featured' | 'price_asc' | 'price_desc' | 'top_rated';

/** The orders a listing may come in. Ties keep the featured order, so a listing never shuffles. */
const SORTS: Record<Sort, (a: Summary, b: Summary) => number> = {
  featured: () => 0,
  price_asc: (a, b) => a.priceCents - b.priceCents,
  price_desc: (a, b) => b.priceCents - a.priceCents,
  top_rated: (a, b) => (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0) || b.ratingCount - a.ratingCount,
};

/** The words of a search, safe inside LIKE: its wildcards are only text there. */
const likeText = (text: string): string => text.replace(/[\\%_]/g, (wildcard) => `\\${wildcard}`);

export function productRoutes(dataSource: DataSource, cache: ProductCache): Router {
  const router = Router();

  router.get('/categories', async (_req, res) => {
    const categories = await dataSource.getRepository(Category).find({ order: { position: 'ASC' } });
    res.json(categories.map(({ id, name, slug }) => ({ id, name, slug })));
  });

  router.get('/products', async (req, res) => {
    const { category = '', q = '', sort = 'featured' } = req.query as { category?: string; q?: string; sort?: Sort };
    const words = q.trim().toLowerCase();
    const items = await cache.getList(`${category}|${words}|${sort}`, async () => {
      const slugs = await categorySlugs(dataSource);
      const stars = await ratings(dataSource);
      const query = dataSource.getRepository(Product).createQueryBuilder('product').where('product.active = true');
      if (words !== '') {
        query.andWhere(`lower(product.name) like :words escape '\\'`, { words: `%${likeText(words)}%` });
      }
      const products = await query.orderBy('product.position', 'ASC').getMany();
      return products
        .map((product) => productSummaryView(product, slugs.get(product.categoryId) ?? '', stars.get(product.id) ?? NO_RATING))
        .filter((product) => category === '' || product.category === category)
        .sort(SORTS[sort]);
    });
    res.json({ items });
  });

  router.get('/products/:slug', async (req, res) => {
    const { slug } = req.params;
    const product = await cache.getProduct(slug, async () => {
      const found = await activeProduct(dataSource, slug);
      if (!found) {
        return undefined;
      }
      const slugs = await categorySlugs(dataSource);
      const stars = await ratings(dataSource, found.id);
      return productView(found, slugs.get(found.categoryId) ?? '', stars.get(found.id) ?? NO_RATING);
    });
    if (!product) {
      throw new NotFoundError('Product not found');
    }
    res.json(product);
  });

  return router;
}
