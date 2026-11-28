import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { today } from '../clock.ts';
import { couponDescription } from '../coupons.ts';
import { priceCart, withCouponField } from '../orders.ts';
import type { CartLine } from '../orders.ts';

/** Checking a coupon and quoting a cart. Both work for a guest too: the cart lives in the browser. */
export function cartRoutes(dataSource: DataSource): Router {
  const router = Router();

  router.post('/coupons/validate', async (req, res) => {
    const { code, items } = req.body as { code: string; items: CartLine[] };
    const cart = await withCouponField('code', () => priceCart(dataSource.manager, { items, couponCode: code }, req.session.userId, today()));
    res.json({ code: cart.coupon!.code, description: couponDescription(cart.coupon!), discountCents: cart.totals.discountCents });
  });

  router.post('/cart/quote', async (req, res) => {
    const { items, couponCode } = req.body as { items: CartLine[]; couponCode?: string | null };
    const cart = await withCouponField('couponCode', () => priceCart(dataSource.manager, { items, couponCode }, req.session.userId, today()));
    res.json({
      lines: cart.lines.map((line) => ({
        productId: line.product.id,
        slug: line.product.slug,
        name: line.product.name,
        image: line.product.images[0] ?? '',
        color: line.color,
        unitPriceCents: line.product.priceCents,
        quantity: line.quantity,
        lineTotalCents: line.product.priceCents * line.quantity,
        stock: line.product.stock,
      })),
      coupon: cart.coupon && { code: cart.coupon.code, description: couponDescription(cart.coupon) },
      subtotalCents: cart.totals.subtotalCents,
      discountCents: cart.totals.discountCents,
      shippingCents: cart.totals.shippingCents,
      taxCents: cart.totals.taxCents,
      totalCents: cart.totals.totalCents,
      // Nothing is paid before there is an order.
      installments: cart.totals.installments.map((part) => ({ ...part, paidOn: null })),
    });
  });

  return router;
}
