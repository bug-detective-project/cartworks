import type { DataSource, EntityManager } from 'typeorm';
import { In, Not } from 'typeorm';
import { applyCoupon, couponMessage } from './coupons.ts';
import { Coupon } from './entities/Coupon.ts';
import { Installment } from './entities/Installment.ts';
import { Order, orderNumber } from './entities/Order.ts';
import type { PaymentPlan } from './entities/Order.ts';
import { OrderItem } from './entities/OrderItem.ts';
import { Product } from './entities/Product.ts';
import type { ReturnRequest } from './entities/ReturnRequest.ts';
import type { User } from './entities/User.ts';
import { ConflictError, UnprocessableError } from './errors.ts';
import { quote } from './pricing.ts';
import type { Quote } from './pricing.ts';
import { zipProblem } from './zip.ts';

/** A line of a cart as the browser sends it: which product and how many. Never a price. */
export interface CartLine {
  productId: number;
  quantity: number;
  color?: string | null;
}

export interface ShippingAddress {
  name: string;
  street: string;
  unit?: string | null;
  city: string;
  state: string;
  zip: string;
}

export interface OrderInput {
  items: CartLine[];
  couponCode?: string | null;
  paymentPlan: PaymentPlan;
  address: ShippingAddress;
  /** The total the customer saw, when the screen sends it. */
  expectedTotalCents?: number;
}

export interface PricedLine {
  product: Product;
  quantity: number;
  color: string | null;
}

export interface PricedCart {
  lines: PricedLine[];
  coupon: Coupon | null;
  totals: Quote;
}

/** A coupon that cannot be used, with the words for the shopper. The route decides which field they go on. */
export class CouponRefused extends Error {}

/**
 * What a cart costs today. Prices come from the database, never from the cart; the coupon is
 * checked by the one rule of coupons, with the customer's earlier orders (a guest has none).
 * `products`, when given, are the rows already read (and locked) by whoever places an order.
 */
export async function priceCart(
  manager: EntityManager,
  cart: { items: CartLine[]; couponCode?: string | null },
  userId: number | undefined,
  today: string,
  products?: Product[],
): Promise<PricedCart> {
  const found = products ?? (await manager.findBy(Product, { id: In(cart.items.map((item) => item.productId)) }));
  const byId = new Map(found.filter((product) => product.active).map((product) => [product.id, product]));
  const lines = cart.items.map((item) => {
    const product = byId.get(item.productId);
    if (!product) {
      throw new UnprocessableError({ items: 'A product in your cart is no longer for sale' });
    }
    return { product, quantity: item.quantity, color: item.color ?? null };
  });
  const priced = lines.map((line) => ({ unitPriceCents: line.product.priceCents, quantity: line.quantity }));
  const subtotalCents = priced.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);

  let coupon: Coupon | null = null;
  let discountCents = 0;
  const code = cart.couponCode?.trim().toUpperCase();
  if (code) {
    coupon = await manager.findOneBy(Coupon, { code });
    if (!coupon) {
      throw new CouponRefused('This coupon does not exist.');
    }
    // A canceled order gives the coupon back.
    const previousUses = userId === undefined ? 0 : await manager.countBy(Order, { userId, couponCode: code, status: Not('canceled') });
    const applied = applyCoupon(coupon, { subtotalCents, today, previousUses });
    if (!applied.ok) {
      throw new CouponRefused(couponMessage(applied.reason, coupon));
    }
    discountCents = applied.discountCents;
  }
  return { lines, coupon, totals: quote(priced, discountCents, today) };
}

/** Runs something that prices a cart, turning a refused coupon into 422 on the field the route names. */
export async function withCouponField<T>(field: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof CouponRefused) {
      throw new UnprocessableError({ [field]: error.message });
    }
    throw error;
  }
}

/** What the shop says when a product cannot cover the units asked for. */
function stockProblem(product: Product): string {
  return product.stock === 0 ? `${product.name} is sold out` : `Only ${product.stock} left of ${product.name}`;
}

/**
 * Places an order: the order, its lines, its installments and the stock taken, all or nothing.
 * Everything happens inside one transaction, and the products are locked first, in the order of
 * their ids: two orders for the last units wait for each other, and the second one sees what the
 * first left. A problem at any step leaves the database exactly as it was.
 */
export async function placeOrder(dataSource: DataSource, user: User, input: OrderInput, today: string): Promise<Order> {
  const zip = zipProblem(input.address.zip);
  if (zip) {
    throw new UnprocessableError({ zip });
  }
  return dataSource.transaction(async (manager) => {
    const ids = [...new Set(input.items.map((item) => item.productId))].sort((a, b) => a - b);
    const products = await manager.find(Product, { where: { id: In(ids) }, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' } });
    const cart = await priceCart(manager, input, user.id, today, products);

    // The same product in two colors is two lines of the cart and one stock.
    const wanted = new Map<number, number>();
    for (const line of cart.lines) {
      wanted.set(line.product.id, (wanted.get(line.product.id) ?? 0) + line.quantity);
    }
    for (const line of cart.lines) {
      if (wanted.get(line.product.id)! > line.product.stock) {
        throw new ConflictError('Some items are no longer available', { items: stockProblem(line.product) });
      }
    }

    const { totals } = cart;
    // A price, the shipping or a coupon changed after the customer last saw the total: nobody pays a total they did not see.
    if (input.expectedTotalCents !== undefined && input.expectedTotalCents !== totals.totalCents) {
      throw new ConflictError('A price changed since you opened this page. Check the new total and place the order again.');
    }
    const order = await manager.save(
      manager.create(Order, {
        userId: user.id,
        status: 'processing',
        subtotalCents: totals.subtotalCents,
        discountCents: totals.discountCents,
        couponCode: cart.coupon?.code ?? null,
        shippingCents: totals.shippingCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        paymentPlan: input.paymentPlan,
        shipName: input.address.name.trim(),
        shipStreet: input.address.street.trim(),
        shipUnit: input.address.unit?.trim() || null,
        shipCity: input.address.city.trim(),
        shipState: input.address.state,
        shipZip: input.address.zip.trim(),
        placedOn: today,
        deliveredOn: null,
      }),
    );
    await manager.save(
      cart.lines.map((line, index) =>
        manager.create(OrderItem, {
          orderId: order.id,
          productId: line.product.id,
          name: line.product.name,
          color: line.color,
          image: line.product.images[0] ?? '',
          unitPriceCents: line.product.priceCents,
          quantity: line.quantity,
          discountCents: totals.lineDiscounts[index]!,
        }),
      ),
    );
    if (input.paymentPlan === 'pay_in_4') {
      // The first payment is made with the order.
      await manager.save(totals.installments.map((part) => manager.create(Installment, { ...part, orderId: order.id, paidOn: part.sequence === 1 ? today : null })));
    }
    for (const [productId, quantity] of wanted) {
      await manager.decrement(Product, { id: productId }, 'stock', quantity);
    }
    return order;
  });
}

/** An order with everything its page shows. */
export async function loadOrder(dataSource: DataSource | EntityManager, id: number): Promise<Order | null> {
  const [order] = await loadOrders(dataSource, { id });
  return order ?? null;
}

export function loadOrders(dataSource: DataSource | EntityManager, where: { id?: number; userId?: number } = {}): Promise<Order[]> {
  return dataSource.getRepository(Order).find({
    where,
    relations: { user: true, items: true, installments: true, returns: { items: true } },
    order: { placedOn: 'DESC', id: 'DESC', items: { id: 'ASC' }, installments: { sequence: 'ASC' }, returns: { id: 'ASC' } },
  });
}

export function returnView(request: ReturnRequest) {
  return {
    id: request.id,
    orderId: request.orderId,
    status: request.status,
    reason: request.reason,
    refundCents: request.refundCents,
    requestedOn: request.requestedOn,
    decidedOn: request.decidedOn,
    items: request.items.map((item) => ({ orderItemId: item.orderItemId, quantity: item.quantity })),
  };
}

/** How many units of each line of an order a pending or approved return already holds. */
export function heldByReturns(order: Order): Map<number, number> {
  const held = new Map<number, number>();
  for (const request of order.returns.filter((candidate) => candidate.status !== 'refused')) {
    for (const item of request.items) {
      held.set(item.orderItemId, (held.get(item.orderItemId) ?? 0) + item.quantity);
    }
  }
  return held;
}

/** An order as the API shows it, loaded by `loadOrders`. */
export function orderView(order: Order) {
  const held = heldByReturns(order);
  return {
    id: order.id,
    number: orderNumber(order.id),
    status: order.status,
    placedOn: order.placedOn,
    deliveredOn: order.deliveredOn,
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    couponCode: order.couponCode,
    shippingCents: order.shippingCents,
    taxCents: order.taxCents,
    totalCents: order.totalCents,
    paymentPlan: order.paymentPlan,
    shipTo: { name: order.shipName, street: order.shipStreet, unit: order.shipUnit, city: order.shipCity, state: order.shipState, zip: order.shipZip },
    customer: { name: order.user.name, email: order.user.email },
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name,
      color: item.color,
      image: item.image,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
      discountCents: item.discountCents,
      returnableQuantity: item.quantity - (held.get(item.id) ?? 0),
    })),
    installments: order.installments.map(({ sequence, dueOn, amountCents, paidOn }) => ({ sequence, dueOn, amountCents, paidOn })),
    returns: order.returns.map(returnView),
  };
}
