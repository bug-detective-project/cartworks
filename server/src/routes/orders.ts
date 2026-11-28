import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { In } from 'typeorm';
import { currentUser, requireUser } from '../auth.ts';
import { today } from '../clock.ts';
import { Product } from '../entities/Product.ts';
import { NotFoundError } from '../errors.ts';
import { loadOrder, loadOrders, orderView, placeOrder, withCouponField } from '../orders.ts';
import type { OrderInput } from '../orders.ts';
import type { ProductCache } from '../productCache.ts';

export function orderRoutes(dataSource: DataSource, cache: ProductCache): Router {
  const router = Router();
  router.use('/orders', requireUser(dataSource));

  router.post('/orders', async (req, res) => {
    const placed = await withCouponField('couponCode', () => placeOrder(dataSource, currentUser(res), req.body as OrderInput, today()));
    const order = (await loadOrder(dataSource, placed.id))!;
    // The stock of these products changed: the shop must not keep showing the old one.
    const bought = await dataSource.getRepository(Product).findBy({ id: In(order.items.map((item) => item.productId)) });
    for (const product of bought) {
      await cache.invalidate(product.slug);
    }
    res.status(201).json(orderView(order));
  });

  router.get('/orders', async (_req, res) => {
    res.json((await loadOrders(dataSource, { userId: currentUser(res).id })).map(orderView));
  });

  router.get('/orders/:id', async (req, res) => {
    const user = currentUser(res);
    const order = await loadOrder(dataSource, Number(req.params.id));
    // An order is its customer's and the team's. For anyone else it does not exist: the answer
    // does not even tell that the number is taken.
    if (!order || (order.userId !== user.id && user.role === 'customer')) {
      throw new NotFoundError('Order not found');
    }
    res.json(orderView(order));
  });

  return router;
}
