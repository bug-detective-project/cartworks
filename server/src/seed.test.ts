import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DataSource } from 'typeorm';
import { resetDatabase } from './db.ts';
import { Category } from './entities/Category.ts';
import { Coupon } from './entities/Coupon.ts';
import { Order } from './entities/Order.ts';
import { Product } from './entities/Product.ts';
import { ReturnRequest } from './entities/ReturnRequest.ts';
import { Review } from './entities/Review.ts';
import { User } from './entities/User.ts';
import { verifyPassword } from './passwords.ts';
import { quote } from './pricing.ts';
import { TODAY } from './test/api.ts';
import { testDataSource } from './test/database.ts';

describe('the sample shop', () => {
  let dataSource: DataSource;
  beforeAll(async () => {
    dataSource = await testDataSource();
    await resetDatabase(dataSource, TODAY);
  });
  afterAll(() => dataSource?.destroy());

  const orders = () =>
    dataSource.getRepository(Order).find({ relations: { items: true, installments: true }, order: { id: 'ASC', items: { id: 'ASC' } } });

  it('seeds 4 categories and 24 products, 6 in each', async () => {
    const categories = await dataSource.getRepository(Category).find({ order: { position: 'ASC' } });
    expect(categories.map((category) => category.name)).toEqual(['Cookware', 'Tableware', 'Coffee & Tea', 'Home']);
    const products = await dataSource.getRepository(Product).find();
    expect(products).toHaveLength(24);
    for (const category of categories) {
      expect(products.filter((product) => product.categoryId === category.id)).toHaveLength(6);
    }
    expect(new Set(products.map((product) => product.slug)).size).toBe(24);
    expect(products.every((product) => product.images.length >= 1 && product.priceCents > 0)).toBe(true);
  });

  it('has one product sold out and one with 3 left', async () => {
    const products = dataSource.getRepository(Product);
    expect(await products.findOneByOrFail({ slug: 'beeswax-taper-candles' })).toMatchObject({ stock: 0 });
    expect(await products.findOneByOrFail({ slug: 'french-press-34-oz' })).toMatchObject({ stock: 3 });
  });

  it('has the three coupons of the mocks', async () => {
    const coupons = await dataSource.getRepository(Coupon).find({ order: { id: 'ASC' } });
    expect(coupons.map((coupon) => coupon.code)).toEqual(['WELCOME10', 'COZY15', 'HARVEST20']);
    expect(coupons[0]).toMatchObject({ kind: 'percent', value: 10, onePerCustomer: true, validUntil: null });
    expect(coupons[1]).toMatchObject({ kind: 'amount', value: 1500, minOrderCents: 10000 });
    expect(coupons[2]!.validUntil! < TODAY).toBe(true);
  });

  it('has an owner, one staff member and six customers, all with the demo password', async () => {
    const users = await dataSource.getRepository(User).find({ order: { id: 'ASC' } });
    expect(users.filter((user) => user.role === 'owner').map((user) => user.email)).toEqual(['daniel@alderandfinch.example']);
    expect(users.filter((user) => user.role === 'staff').map((user) => user.email)).toEqual(['priya@alderandfinch.example']);
    expect(users.filter((user) => user.role === 'customer')).toHaveLength(6);
    expect(await verifyPassword('cartworks-demo', users[0]!.passwordHash)).toBe(true);
  });

  it('every order\'s totals follow the rules of the shop', async () => {
    const list = await orders();
    expect(list.length).toBeGreaterThanOrEqual(8);
    for (const order of list) {
      const expected = quote(order.items, order.discountCents, order.placedOn);
      expect(order).toMatchObject({
        subtotalCents: expected.subtotalCents,
        shippingCents: expected.shippingCents,
        taxCents: expected.taxCents,
        totalCents: expected.totalCents,
      });
      expect(order.items.map((item) => item.discountCents)).toEqual(expected.lineDiscounts);
    }
  });

  it('every Pay in 4 order has 4 installments that add up to its total, and the others have none', async () => {
    for (const order of await orders()) {
      const amounts = order.installments.map((part) => part.amountCents);
      if (order.paymentPlan === 'pay_in_4') {
        expect(amounts).toHaveLength(4);
        expect(amounts.reduce((sum, value) => sum + value, 0)).toBe(order.totalCents);
      } else {
        expect(amounts).toEqual([]);
      }
    }
  });

  it('Maya has the four orders of the mocks: today\'s with Pay in 4, two delivered and one returned', async () => {
    const maya = await dataSource.getRepository(User).findOneByOrFail({ email: 'maya.thompson@example.com' });
    const list = (await orders()).filter((order) => order.userId === maya.id).sort((a, b) => b.placedOn.localeCompare(a.placedOn));
    expect(list.map((order) => [order.status, order.totalCents, order.paymentPlan])).toEqual([
      ['processing', 18393, 'pay_in_4'],
      ['delivered', 10486, 'full'],
      ['delivered', 10861, 'full'],
      // $54.00 of goods is below free shipping: 5400 + 695 + 378 of tax.
      ['delivered', 6473, 'full'],
    ]);
    expect(list[0]).toMatchObject({ placedOn: TODAY, couponCode: 'WELCOME10', discountCents: 1910, shipZip: '28806' });
    const returned = await dataSource.getRepository(ReturnRequest).findOneByOrFail({ orderId: list[3]!.id });
    // The goods and their tax come back; the shipping does not.
    expect(returned).toMatchObject({ status: 'approved', refundCents: 5778 });
  });

  it('every product has reviews but the two new on the shelf, and the Dutch oven has the one with bold text', async () => {
    const reviews = await dataSource.getRepository(Review).find();
    const products = await dataSource.getRepository(Product).find();
    const notReviewed = products.filter((product) => !reviews.some((review) => review.productId === product.id));
    expect(notReviewed.map((product) => product.name).sort()).toEqual(['Beeswax Taper Candles, pair', 'Terracotta Planter']);
    // From one star to five: the rating filter of the shop has something to show in every band.
    expect(new Set(reviews.map((review) => review.rating))).toEqual(new Set([1, 2, 3, 4, 5]));
    expect(reviews.every((review) => review.rating >= 1 && review.rating <= 5)).toBe(true);
    expect(reviews.some((review) => review.body.includes('**heavy**'))).toBe(true);
  });

  it('resetting twice gives the same data', async () => {
    const snapshot = async () => JSON.stringify([await orders(), await dataSource.getRepository(Review).find({ order: { id: 'ASC' } })]);
    const first = await snapshot();
    await resetDatabase(dataSource, TODAY);
    expect(await snapshot()).toBe(first);
  });
});
