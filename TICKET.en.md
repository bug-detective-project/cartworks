# CW-201: The first-order coupon WELCOME10 works on every order

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | High |
| Reporter | Daniel Reyes (Owner) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (coupons, cart, orders) |
| Labels | `api`, `coupons`, `orders` |
| Sprint | CW Sprint 1 |
| Created | Nov 23, 2026 17:30 |

## Description

**WELCOME10** takes 10% off a customer's first order. It is marked "one per customer" in the store admin, and the **Used** column was supposed to stay close to the number of new customers.

This month it shows almost three times as many uses as new customers. I picked one name from the list: the same customer used WELCOME10 on four orders in two weeks.

I tried it with Maya's sample account, which already has an order with WELCOME10. The cart page accepted the code, the checkout showed the discount, and the order went through with 10% off again.

COZY15, which anyone may use as often as they like, is fine. It is only the coupons of one use per customer.

## Steps to reproduce

**Maya Thompson** (`maya.thompson@example.com`, password `cartworks-demo`) used WELCOME10 on her order of today.

1. Sign in as Maya and add **Cast Iron Teapot** to the cart.
2. On the cart page, type `WELCOME10` in **Coupon code** and click **Apply**.
3. Go to the checkout and place the order.

Or, in the VS Code terminal, with the app running (use the teapot's id from `curl http://localhost:3001/api/products/cast-iron-teapot`):

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -H 'Content-Type: application/json' -d '{"code":"WELCOME10","items":[{"productId":14,"quantity":1}]}' http://localhost:3001/api/coupons/validate
```

## Expected result

- The cart page refuses the code under the field: "You have already used this coupon."
- The API answers 422 with that message on the field that carried the code.
- No order of Maya's gets WELCOME10 again.

## Actual result

- The code is accepted: "WELCOME10 · 10% off", and the order is placed with the discount.

## Acceptance criteria

- [ ] A customer who has an order with a one-per-customer coupon is refused when **checking** the code (`POST /api/coupons/validate`, 422 on `code`).
- [ ] The same customer is refused when the cart is **quoted** with it (`POST /api/cart/quote`, 422 on `couponCode`).
- [ ] The same customer is refused when **placing an order** with it (`POST /api/orders`, 422 on `couponCode`), and nothing is stored.
- [ ] A customer who never used it may use it once, and is refused in the three places afterwards.
- [ ] A guest may still check a code and get a quote with it: a guest has no orders yet.
- [ ] A canceled order does not count as a use.
- [ ] Coupons that are not one per customer keep working as today.

## Environment

- CartWorks 1.0
- Any browser; also with curl

## Activity

**Nora Whitfield** · Nov 23, 2026 18:05
> The orders table has everything needed to tell: each order keeps the code of the coupon it used and the customer it belongs to. The coupon itself says whether it is one per customer.
