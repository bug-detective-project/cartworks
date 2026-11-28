import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { In, Not } from 'typeorm';
import { currentUser, requireRole, requireUser } from '../auth.ts';
import { NO_RATING, categorySlugs, ratings } from '../catalog.ts';
import { today } from '../clock.ts';
import { couponDescription } from '../coupons.ts';
import { Category } from '../entities/Category.ts';
import { Coupon } from '../entities/Coupon.ts';
import { Order } from '../entities/Order.ts';
import type { OrderStatus } from '../entities/Order.ts';
import { OrderItem } from '../entities/OrderItem.ts';
import { Product } from '../entities/Product.ts';
import { ReturnRequest } from '../entities/ReturnRequest.ts';
import { User } from '../entities/User.ts';
import type { Role } from '../entities/User.ts';
import { ConflictError, FIELDS_MESSAGE, NotFoundError, UnprocessableError } from '../errors.ts';
import { loadOrder, loadOrders, orderView, returnView } from '../orders.ts';
import type { ProductCache } from '../productCache.ts';
import { slugOf } from '../slug.ts';
import { filled } from '../text.ts';
import { productView, userView } from '../views.ts';

/** An active product with fewer units than this is low on stock. */
const LOW_STOCK = 5;

/**
 * The store admin. Staff and the owner handle orders, returns, products and coupons; only the
 * owner sees people and changes roles. Whatever changes a product tells the product cache, so the
 * shop shows the new price or stock at once.
 */
export function adminRoutes(dataSource: DataSource, cache: ProductCache): Router {
  const router = Router();
  const products = dataSource.getRepository(Product);
  const coupons = dataSource.getRepository(Coupon);
  const users = dataSource.getRepository(User);
  router.use('/admin', requireUser(dataSource), requireRole('staff', 'owner'));

  /** Tells the cache about every product of these ids. */
  const forget = async (ids: number[]) => {
    for (const product of await products.findBy({ id: In(ids) })) {
      await cache.invalidate(product.slug);
    }
  };

  const adminProductView = async (product: Product) => {
    const slugs = await categorySlugs(dataSource);
    const stars = await ratings(dataSource, product.id);
    return { ...productView(product, slugs.get(product.categoryId) ?? '', stars.get(product.id) ?? NO_RATING), active: product.active, categoryId: product.categoryId };
  };

  router.get('/admin/summary', async (_req, res) => {
    const day = today();
    const [sales]: { total: string | null; orders: string }[] = await dataSource.query(
      `select sum(total_cents) as total, count(*) as orders from orders where placed_on = $1 and status <> 'canceled'`,
      [day],
    );
    res.json({
      // The total of the day, ready for the screen.
      salesTodayCents: (Number(sales?.total ?? 0) / 100).toFixed(2),
      ordersToday: Number(sales?.orders ?? 0),
      toShip: await dataSource.getRepository(Order).countBy({ status: 'processing' }),
      returnRequests: await dataSource.getRepository(ReturnRequest).countBy({ status: 'requested' }),
      lowStock: await products.createQueryBuilder('product').where('product.active = true and product.stock < :low', { low: LOW_STOCK }).getCount(),
    });
  });

  router.get('/admin/orders', async (_req, res) => {
    res.json((await loadOrders(dataSource)).map(orderView));
  });

  router.patch('/admin/orders/:id', async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body as { status: OrderStatus };
    const returned = await dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!order) {
        throw new NotFoundError('Order not found');
      }
      if (order.status === 'canceled' && status !== 'canceled') {
        throw new ConflictError('A canceled order cannot be reopened');
      }
      // What was delivered is with the customer: it comes back through a return, never by canceling.
      if (status === 'canceled' && order.status !== 'canceled' && order.deliveredOn !== null) {
        throw new ConflictError('A delivered order cannot be canceled');
      }
      const items = await manager.findBy(OrderItem, { orderId: id });
      // Canceling gives back what the order took, once.
      const giveBack = status === 'canceled' && order.status !== 'canceled';
      for (const item of giveBack ? items : []) {
        await manager.increment(Product, { id: item.productId }, 'stock', item.quantity);
      }
      // The day of the first delivery stays: the 30 days of a return count from it, whatever the status does later.
      if (status === 'delivered') {
        order.deliveredOn ??= today();
      }
      order.status = status;
      await manager.save(order);
      return giveBack ? items.map((item) => item.productId) : [];
    });
    await forget(returned);
    res.json(orderView((await loadOrder(dataSource, id))!));
  });

  router.patch('/admin/returns/:id', async (req, res) => {
    const id = Number(req.params.id);
    const { decision } = req.body as { decision: 'approve' | 'refuse' };
    const back = await dataSource.transaction(async (manager) => {
      const request = await manager.findOne(ReturnRequest, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!request) {
        throw new NotFoundError('Return not found');
      }
      if (request.status !== 'requested') {
        throw new ConflictError('This return was already decided');
      }
      request.status = decision === 'approve' ? 'approved' : 'refused';
      request.decidedOn = today();
      await manager.save(request);
      if (decision === 'refuse') {
        return [];
      }
      // What comes back goes on the shelf again.
      const lines: { product_id: number; quantity: number }[] = await manager.query(
        `select order_items.product_id, return_items.quantity from return_items
         join order_items on order_items.id = return_items.order_item_id where return_items.return_request_id = $1`,
        [id],
      );
      for (const line of lines) {
        await manager.increment(Product, { id: line.product_id }, 'stock', line.quantity);
      }
      return lines.map((line) => line.product_id);
    });
    await forget(back);
    res.json(returnView(await dataSource.getRepository(ReturnRequest).findOneOrFail({ where: { id }, relations: { items: true } })));
  });

  router.get('/admin/products', async (_req, res) => {
    const slugs = await categorySlugs(dataSource);
    const stars = await ratings(dataSource);
    const list = await products.find({ order: { position: 'ASC' } });
    res.json(
      list.map((product) => ({
        ...productView(product, slugs.get(product.categoryId) ?? '', stars.get(product.id) ?? NO_RATING),
        active: product.active,
        categoryId: product.categoryId,
      })),
    );
  });

  const PRODUCT_TEXT = { name: 'Enter the name of the product', description: 'Describe the product in a sentence or two' };

  /** Checks what the contract cannot: that the category exists and a sale price is above the price. */
  const checkProduct = async (input: { categoryId?: number; priceCents?: number; compareAtCents?: number | null }, product?: Product) => {
    if (input.categoryId !== undefined && !(await dataSource.getRepository(Category).existsBy({ id: input.categoryId }))) {
      throw new UnprocessableError({ categoryId: 'Choose a department' });
    }
    const price = input.priceCents ?? product?.priceCents;
    const before = input.compareAtCents === undefined ? product?.compareAtCents : input.compareAtCents;
    if (price !== undefined && before != null && before <= price) {
      throw new UnprocessableError({ compareAtCents: 'The price before the sale must be above the price' });
    }
  };

  router.post('/admin/products', async (req, res) => {
    const input = req.body as { name: string; description: string; priceCents: number; compareAtCents?: number | null; stock: number; categoryId: number; active?: boolean };
    const { name, description } = filled({ name: input.name, description: input.description }, PRODUCT_TEXT);
    const slug = slugOf(name);
    if (slug === '' || (await products.existsBy({ slug }))) {
      throw new ConflictError(FIELDS_MESSAGE, { name: 'A product with this name already exists' });
    }
    await checkProduct(input);
    const [last]: { position: number | null }[] = await dataSource.query('select max(position) as position from products');
    const product = await products.save(
      products.create({
        slug,
        name,
        description,
        priceCents: input.priceCents,
        compareAtCents: input.compareAtCents ?? null,
        stock: input.stock,
        categoryId: input.categoryId,
        colors: [],
        images: [],
        badge: null,
        active: input.active ?? true,
        position: (last?.position ?? 0) + 1,
      }),
    );
    await cache.invalidate(product.slug);
    res.status(201).json(await adminProductView(product));
  });

  router.patch('/admin/products/:id', async (req, res) => {
    const product = await products.findOneBy({ id: Number(req.params.id) });
    if (!product) {
      throw new NotFoundError('Product not found');
    }
    const input = req.body as Partial<Pick<Product, 'name' | 'description' | 'priceCents' | 'compareAtCents' | 'stock' | 'categoryId' | 'active'>>;
    // A name or a description that comes is one with something in it.
    const text = filled(
      { ...(input.name !== undefined && { name: input.name }), ...(input.description !== undefined && { description: input.description }) } as Record<'name' | 'description', string>,
      PRODUCT_TEXT,
    );
    Object.assign(input, text);
    await checkProduct(input, product);
    // The address of a product (its slug) never changes with its name: links to it keep working.
    for (const field of ['name', 'description', 'priceCents', 'compareAtCents', 'stock', 'categoryId', 'active'] as const) {
      if (input[field] !== undefined) {
        Object.assign(product, { [field]: input[field] });
      }
    }
    await products.save(product);
    // Without this the shop would go on showing the old price for up to five minutes.
    await cache.invalidate(product.slug);
    res.json(await adminProductView(product));
  });

  router.delete('/admin/products/:id', async (req, res) => {
    const product = await products.findOneBy({ id: Number(req.params.id) });
    if (!product) {
      throw new NotFoundError('Product not found');
    }
    // Orders keep their own copy of the name, the photo and the price of what was bought.
    await products.remove(product);
    await cache.invalidate(product.slug);
    res.status(204).end();
  });

  const couponView = async (coupon: Coupon) => ({
    id: coupon.id,
    code: coupon.code,
    kind: coupon.kind,
    value: coupon.value,
    minOrderCents: coupon.minOrderCents,
    validUntil: coupon.validUntil,
    onePerCustomer: coupon.onePerCustomer,
    active: coupon.active,
    uses: await dataSource.getRepository(Order).countBy({ couponCode: coupon.code, status: Not('canceled') }),
    description: couponDescription(coupon),
  });

  router.get('/admin/coupons', async (_req, res) => {
    res.json(await Promise.all((await coupons.find({ order: { id: 'ASC' } })).map(couponView)));
  });

  router.post('/admin/coupons', async (req, res) => {
    const input = req.body as { code: string; kind: 'percent' | 'amount'; value: number; minOrderCents?: number; validUntil?: string | null; onePerCustomer?: boolean };
    const code = input.code.toUpperCase();
    if (input.kind === 'percent' && input.value > 100) {
      throw new UnprocessableError({ value: 'A percentage goes from 1 to 100' });
    }
    if (await coupons.existsBy({ code })) {
      throw new ConflictError(FIELDS_MESSAGE, { code: 'A coupon with this code already exists' });
    }
    const coupon = await coupons.save(
      coupons.create({
        code,
        kind: input.kind,
        value: input.value,
        minOrderCents: input.minOrderCents ?? 0,
        validUntil: input.validUntil ?? null,
        onePerCustomer: input.onePerCustomer ?? false,
        active: true,
      }),
    );
    res.status(201).json(await couponView(coupon));
  });

  router.delete('/admin/coupons/:id', async (req, res) => {
    const removed = await coupons.delete({ id: Number(req.params.id) });
    if ((removed.affected ?? 0) === 0) {
      throw new NotFoundError('Coupon not found');
    }
    res.status(204).end();
  });

  // People: the owner only.
  router.get('/admin/users', requireRole('owner'), async (_req, res) => {
    res.json((await users.find({ order: { id: 'ASC' } })).map(userView));
  });

  router.put('/admin/users/:id/role', requireRole('owner'), async (req, res) => {
    const id = Number(req.params.id);
    const { role } = req.body as { role: Role };
    // An owner who gave their own role away could leave the shop with nobody to give it back.
    if (id === currentUser(res).id) {
      throw new UnprocessableError({ role: 'You cannot change your own role' });
    }
    const user = await users.findOneBy({ id });
    if (!user) {
      throw new NotFoundError('Account not found');
    }
    user.role = role;
    res.json(userView(await users.save(user)));
  });

  return router;
}
