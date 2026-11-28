# Solution: One path prices a cart, and it counts the customer's earlier orders

**Root cause.** The rule exists: `applyCoupon` in `server/src/coupons.ts` refuses a one-per-customer coupon when `previousUses > 0`. But `previousUses` was optional, and the block that applies a coupon had been copied into three places (checking a code, quoting a cart, placing an order). None of the copies counted the customer's earlier orders, so the rule always ran with zero and never refused.

## Step by step

1. **Reproduce it** as Maya: WELCOME10 is accepted on the cart page and on a new order.
2. **Find every place a coupon is applied.** `POST /coupons/validate` and `POST /cart/quote` in `server/src/routes/cart.ts`, and `placeOrder` in `server/src/orders.ts`. Three copies of: find the coupon, `applyCoupon(coupon, { subtotalCents, today })`, 422 on refusal.
3. **See what the rule needs.** `applyCoupon` checks `coupon.onePerCustomer && previousUses > 0`. Nobody gives it `previousUses`.
4. **Bring the three copies into one function** in `server/src/orders.ts`, which prices the lines, finds the coupon and counts the earlier uses:

   ```ts
   export async function priceCart(manager, cart, userId, today, products?) {
     // …the lines and the subtotal, as before…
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
   ```

   Each route calls it and names the field its request used for the code (`code` on validate, `couponCode` on quote and on the order), through a small wrapper that turns `CouponRefused` into a 422 on that field.
5. **Make the rule impossible to skip.** In `applyCoupon`, `previousUses` becomes required: a caller that forgets it does not compile.
6. **Close the last gap in `placeOrder`.** Two orders of the same customer sent at the same moment would both count zero. Inside the transaction, lock the customer's row before counting when the order brings a coupon:

   ```ts
   if (input.couponCode) {
     await manager.findOne(User, { where: { id: user.id }, lock: { mode: 'pessimistic_write' } });
   }
   ```

The reference also adds a regression test, `server/src/routes/couponOnce.test.ts`: refused for the customer who used it in the three places, accepted once and then refused for a new customer, accepted for a guest, and given back by a canceled order.

Then run `npm test`, try WELCOME10 as Maya again, and move the card to **In QA**.
