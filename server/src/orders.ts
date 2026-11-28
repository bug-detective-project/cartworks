import type { DataSource, EntityManager } from 'typeorm';
import { In } from 'typeorm';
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
import { filled } from './text.ts';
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

/**
 * The lines of a cart with today's products and prices, and what they add up to. Prices come from
 * the database, never from the cart. `products`, when given, are the rows already read (and
 * locked) by whoever places an order.
 */
export async function cartLines(manager: EntityManager, items: CartLine[], products?: Product[]): Promise<{ lines: PricedLine[]; subtotalCents: number }> {
  const found = products ?? (await manager.findBy(Product, { id: In(items.map((item) => item.productId)) }));
  const byId = new Map(found.filter((product) => product.active).map((product) => [product.id, product]));
  // A product that was hidden or removed while it sat in a cart: each such line is named by its
  // place in the cart, so the screen can say which products they are (the cart knows their names).
  const gone = items.flatMap((item, index) => (byId.has(item.productId) ? [] : [index]));
  if (gone.length > 0) {
    throw new UnprocessableError({ items: 'A product in your cart is no longer for sale', ...Object.fromEntries(gone.map((index) => [`items.${index}`, 'No longer for sale'])) });
  }
  const lines = items.map((item) => ({ product: byId.get(item.productId)!, quantity: item.quantity, color: item.color ?? null }));
  return { lines, subtotalCents: lines.reduce((sum, line) => sum + line.product.priceCents * line.quantity, 0) };
}

/** The totals of some priced lines with a discount: the tax, the shipping and the four payments. */
export function totalsOf(lines: PricedLine[], discountCents: number, today: string): Quote {
  return quote(
    lines.map((line) => ({ unitPriceCents: line.product.priceCents, quantity: line.quantity })),
    discountCents,
    today,
  );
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
  const { name, street, city } = filled(
    { name: input.address.name, street: input.address.street, city: input.address.city },
    { name: 'Enter the name of who receives the order', street: 'Enter the street address', city: 'Enter the city' },
  );
  const zip = zipProblem(input.address.zip);
  if (zip) {
    throw new UnprocessableError({ zip });
  }
  return dataSource.transaction(async (manager) => {
    const ids = [...new Set(input.items.map((item) => item.productId))].sort((a, b) => a - b);
    const products = await manager.find(Product, { where: { id: In(ids) }, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' } });
    const { lines, subtotalCents } = await cartLines(manager, input.items, products);

    // The coupon of the order, when it brings one.
    let coupon: Coupon | null = null;
    let discountCents = 0;
    const code = input.couponCode?.trim().toUpperCase();
    if (code) {
      coupon = await manager.findOneBy(Coupon, { code });
      if (!coupon) {
        throw new UnprocessableError({ couponCode: 'This coupon does not exist.' });
      }
      const applied = applyCoupon(coupon, { subtotalCents, today });
      if (!applied.ok) {
        throw new UnprocessableError({ couponCode: couponMessage(applied.reason, coupon) });
      }
      discountCents = applied.discountCents;
    }
    const totals = totalsOf(lines, discountCents, today);

    // The same product in two colors is two lines of the cart and one stock.
    const wanted = new Map<number, number>();
    for (const line of lines) {
      wanted.set(line.product.id, (wanted.get(line.product.id) ?? 0) + line.quantity);
    }
    for (const line of lines) {
      if (wanted.get(line.product.id)! > line.product.stock) {
        throw new ConflictError('Some items are no longer available', { items: stockProblem(line.product) });
      }
    }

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
        couponCode: coupon?.code ?? null,
        shippingCents: totals.shippingCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        paymentPlan: input.paymentPlan,
        shipName: name,
        shipStreet: street,
        shipUnit: input.address.unit?.trim() || null,
        shipCity: city,
        shipState: input.address.state,
        shipZip: input.address.zip.trim(),
        placedOn: today,
        deliveredOn: null,
      }),
    );
    await manager.save(
      lines.map((line, index) =>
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
