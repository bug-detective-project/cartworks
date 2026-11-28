import { Router } from 'express';
import type { DataSource } from 'typeorm';
import { today } from '../clock.ts';
import { applyCoupon, couponDescription, couponMessage } from '../coupons.ts';
import { Coupon } from '../entities/Coupon.ts';
import { UnprocessableError } from '../errors.ts';
import { cartLines, totalsOf } from '../orders.ts';
import type { CartLine } from '../orders.ts';

/** Checking a coupon and quoting a cart. Both work for a guest too: the cart lives in the browser. */
export function cartRoutes(dataSource: DataSource): Router {
  const router = Router();

  router.post('/coupons/validate', async (req, res) => {
    const { code, items } = req.body as { code: string; items: CartLine[] };
    const { subtotalCents } = await cartLines(dataSource.manager, items);
    const coupon = await dataSource.getRepository(Coupon).findOneBy({ code: code.trim().toUpperCase() });
    if (!coupon) {
      throw new UnprocessableError({ code: 'This coupon does not exist.' });
    }
    const applied = applyCoupon(coupon, { subtotalCents, today: today() });
    if (!applied.ok) {
      throw new UnprocessableError({ code: couponMessage(applied.reason, coupon) });
    }
    res.json({ code: coupon.code, description: couponDescription(coupon), discountCents: applied.discountCents });
  });

  router.post('/cart/quote', async (req, res) => {
    const { items, couponCode } = req.body as { items: CartLine[]; couponCode?: string | null };
    const { lines, subtotalCents } = await cartLines(dataSource.manager, items);

    // The coupon the cart carries, when it has one.
    let coupon: Coupon | null = null;
    let discountCents = 0;
    const wanted = couponCode?.trim().toUpperCase();
    if (wanted) {
      coupon = await dataSource.getRepository(Coupon).findOneBy({ code: wanted });
      if (!coupon) {
        throw new UnprocessableError({ couponCode: 'This coupon does not exist.' });
      }
      const applied = applyCoupon(coupon, { subtotalCents, today: today() });
      if (!applied.ok) {
        throw new UnprocessableError({ couponCode: couponMessage(applied.reason, coupon) });
      }
      discountCents = applied.discountCents;
    }
    const totals = totalsOf(lines, discountCents, today());
    res.json({
      lines: lines.map((line) => ({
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
      coupon: coupon && { code: coupon.code, description: couponDescription(coupon) },
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      shippingCents: totals.shippingCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      // Nothing is paid before there is an order.
      installments: totals.installments.map((part) => ({ ...part, paidOn: null })),
    });
  });

  return router;
}
