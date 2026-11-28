import { describe, expect, it } from 'vitest';
import { Product } from '../entities/Product.ts';
import { useApi } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

const MAYA = 'maya.thompson@example.com';
const JORDAN = 'jordan.blake@example.com';

interface QuoteBody {
  lines: { productId: number; name: string; unitPriceCents: number; quantity: number; lineTotalCents: number; stock: number; color: string | null }[];
  coupon: { code: string; description: string } | null;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  installments: { amountCents: number; dueOn: string; paidOn: string | null }[];
}

describe('coupons and quotes', () => {
  const api = useApi();
  const idOf = async (slug: string) => (await api.dataSource().getRepository(Product).findOneByOrFail({ slug })).id;
  /** The cart of the mocks: a Dutch oven, two cups and a pair of candles. */
  const cart = async () => [
    { productId: await idOf('enameled-dutch-oven-5-5-qt'), quantity: 1, color: 'Persimmon' },
    { productId: await idOf('stoneware-cup-and-saucer'), quantity: 2, color: 'Lagoon' },
    { productId: await idOf('beeswax-taper-candles'), quantity: 1 },
  ];

  it('quotes the cart of the mocks: 19100, 1910, 0, 1203, 18393', async () => {
    const jordan = await api.as(JORDAN);
    const answer = await jordan.post<QuoteBody>('/api/cart/quote', { items: await cart(), couponCode: 'welcome10' });
    expectContract('quoteCart', answer);
    expect(answer.body).toMatchObject({
      coupon: { code: 'WELCOME10', description: '10% off' },
      subtotalCents: 19100,
      discountCents: 1910,
      shippingCents: 0,
      taxCents: 1203,
      totalCents: 18393,
    });
    expect(answer.body.installments.map((part) => [part.amountCents, part.dueOn, part.paidOn])).toEqual([
      [4599, '2026-11-27', null],
      [4598, '2026-12-11', null],
      [4598, '2026-12-25', null],
      [4598, '2027-01-08', null],
    ]);
    expect(answer.body.lines.map((line) => [line.name, line.color, line.quantity, line.lineTotalCents, line.stock])).toEqual([
      ['Enameled Dutch Oven, 5.5 qt', 'Persimmon', 1, 12900, 24],
      ['Stoneware Cup & Saucer', 'Lagoon', 2, 4400, 48],
      ['Beeswax Taper Candles, pair', null, 1, 1800, 0],
    ]);
  });

  it('quotes for a guest too, without a coupon, with shipping below $75', async () => {
    const answer = await api.post<QuoteBody>('/api/cart/quote', { items: [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }] });
    expectContract('quoteCart', answer);
    expect(answer.body).toMatchObject({ coupon: null, subtotalCents: 6200, discountCents: 0, shippingCents: 695, taxCents: 434, totalCents: 7329 });
  });

  it('quotes an empty cart as nothing to pay', async () => {
    const answer = await api.post<QuoteBody>('/api/cart/quote', { items: [] });
    expectContract('quoteCart', answer);
    expect(answer.body).toMatchObject({ lines: [], subtotalCents: 0, shippingCents: 0, totalCents: 0 });
  });

  it('the quote uses today\'s price, not one the cart sends', async () => {
    const teapot = await idOf('cast-iron-teapot');
    const answer = await api.post<QuoteBody>('/api/cart/quote', { items: [{ productId: teapot, quantity: 1, unitPriceCents: 1, priceCents: 1 }] });
    expect(answer.body.lines[0]).toMatchObject({ unitPriceCents: 6200 });
    expect(answer.body.subtotalCents).toBe(6200);
  });

  it('refuses a product that is not for sale, on the items', async () => {
    await api.dataSource().getRepository(Product).update({ slug: 'cast-iron-teapot' }, { active: false });
    const answer = await api.post('/api/cart/quote', { items: [{ productId: await idOf('cast-iron-teapot'), quantity: 1 }, { productId: 9999, quantity: 1 }] });
    expectContract('quoteCart', answer);
    expect(answer.status).toBe(422);
    // Each line that cannot be sold is named by its place in the cart, so the screen can say which products they are.
    expect(answer.body).toEqual({
      error: 'Check the highlighted fields',
      fields: { 'items': 'A product in your cart is no longer for sale', 'items.0': 'No longer for sale', 'items.1': 'No longer for sale' },
    });
    const mixed = await api.post<{ fields: Record<string, string> }>('/api/cart/quote', { items: [{ productId: await idOf('french-press-34-oz'), quantity: 1 }, { productId: 9999, quantity: 1 }] });
    expect(Object.keys(mixed.body.fields).sort()).toEqual(['items', 'items.1']);
  });

  it('validates WELCOME10 for a first order, in any letter case', async () => {
    const jordan = await api.as(JORDAN);
    const answer = await jordan.post('/api/coupons/validate', { code: ' Welcome10 ', items: await cart() });
    expectContract('validateCoupon', answer);
    expect(answer.body).toEqual({ code: 'WELCOME10', description: '10% off', discountCents: 1910 });
  });

  it('validates for a guest, who has no earlier order', async () => {
    const answer = await api.post('/api/coupons/validate', { code: 'WELCOME10', items: await cart() });
    expect(answer.body).toMatchObject({ discountCents: 1910 });
  });

  it.each([
    ['NOPE', 'This coupon does not exist.'],
    ['HARVEST20', 'This coupon has expired.'],
  ])('refuses %s on the code field', async (code, message) => {
    const answer = await api.post('/api/coupons/validate', { code, items: await cart() });
    expectContract('validateCoupon', answer);
    expect(answer.status).toBe(422);
    expect(answer.body).toEqual({ error: 'Check the highlighted fields', fields: { code: message } });
  });

  it('refuses COZY15 below $100.00 of goods and takes $15.00 off above', async () => {
    const teapot = { productId: await idOf('cast-iron-teapot'), quantity: 1 };
    const below = await api.post('/api/coupons/validate', { code: 'COZY15', items: [teapot] });
    expect(below.body).toMatchObject({ fields: { code: 'This coupon needs an order of at least $100.00.' } });
    const above = await api.post('/api/coupons/validate', { code: 'COZY15', items: [{ ...teapot, quantity: 2 }] });
    expect(above.body).toEqual({ code: 'COZY15', description: '$15.00 off', discountCents: 1500 });
  });

  it('refuses WELCOME10 for a customer who used it: when checking the code and when quoting', async () => {
    const maya = await api.as(MAYA);
    const checked = await maya.post('/api/coupons/validate', { code: 'WELCOME10', items: await cart() });
    expect(checked.status).toBe(422);
    expect(checked.body).toMatchObject({ fields: { code: 'You have already used this coupon.' } });

    const quoted = await maya.post('/api/cart/quote', { items: await cart(), couponCode: 'WELCOME10' });
    expectContract('quoteCart', quoted);
    expect(quoted.status).toBe(422);
    expect(quoted.body).toMatchObject({ fields: { couponCode: 'You have already used this coupon.' } });
  });
});
