import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { currentUser, requireUser } from '../auth.ts';
import { activeProduct } from '../catalog.ts';
import { today } from '../clock.ts';
import { Review } from '../entities/Review.ts';
import { NotFoundError } from '../errors.ts';
import type { ProductCache } from '../productCache.ts';
import { reviewView } from '../views.ts';
import { filled } from '../text.ts';

export function reviewRoutes(dataSource: DataSource, cache: ProductCache): Router {
  const router = Router();
  const reviews = dataSource.getRepository(Review);

  const productOf = async (slug: string) => {
    const product = await activeProduct(dataSource, slug);
    if (!product) {
      throw new NotFoundError('Product not found');
    }
    return product;
  };

  router.get('/products/:slug/reviews', async (req, res) => {
    const product = await productOf(String(req.params.slug));
    const list = await reviews.find({ where: { productId: product.id }, relations: { user: true }, order: { postedOn: 'DESC', id: 'DESC' } });
    res.json(list.map((review) => reviewView(review, review.user.name)));
  });

  router.post('/products/:slug/reviews', requireUser(dataSource), async (req, res) => {
    const product = await productOf(String(req.params.slug));
    const user = currentUser(res);
    const { rating, body } = req.body as { rating: number; title: string; body: string };
    const { title } = filled({ title: (req.body as { title: string }).title, body }, { title: 'Give your review a title', body: 'Write a few words about the product' });
    // Whoever received this product writes as a verified buyer.
    const [received]: unknown[] = await dataSource.query(
      `select 1 from orders join order_items on order_items.order_id = orders.id
       where orders.user_id = $1 and orders.status = 'delivered' and order_items.product_id = $2 limit 1`,
      [user.id, product.id],
    );
    // The text is kept exactly as written. It is text, not markup: showing it safely is the screen's job.
    const review = await reviews.save(
      reviews.create({ productId: product.id, userId: user.id, rating, title, body, verifiedBuyer: received !== undefined, postedOn: today() }),
    );
    // The product's stars changed: its page and the listings must not keep the old ones.
    await cache.invalidate(product.slug);
    res.status(201).json(reviewView(review, user.name));
  });

  return router;
}
