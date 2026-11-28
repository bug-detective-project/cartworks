# CW-106: Bring the coupon logic of three screens into one hook

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Task |
| Status | To Do |
| Priority | Medium |
| Reporter | Nora Whitfield (Store operations) |
| Track | Front-end |
| Affects version | 1.0 |
| Component | Client (cart drawer, cart page, checkout) |
| Labels | `coupons`, `refactoring`, `hooks` |
| Sprint | CW Sprint 1 |
| Created | Nov 26, 2026 09:15 |

## Description

Three screens let a customer use a coupon: the cart drawer, the cart page and the checkout. Each one has its own copy of the same logic: keep the refusal message, apply a code by asking the server, remove the coupon. The three copies were pasted from one another and then renamed, so they look different and do the same.

It costs us every time coupons change. Last month we changed the wording of one error and fixed it in two of the three places. I would like the three screens to share one piece of logic before we touch coupons again.

**This is not a bug.** Nothing the customer sees should change: same field, same button, same messages, same behavior on every screen. Only the code moves.

## What to build

A React hook, `useCoupon`, in `client/src/hooks/useCoupon.ts`, that holds everything the three copies repeat:

| It gives | What it is |
| --- | --- |
| `code` | The coupon of the cart, or `null` |
| `error` | Why the last code tried was refused, or `null` |
| `pending` | `true` while the server is checking a code |
| `apply(code)` | Checks the code with the server and keeps it in the cart when accepted |
| `remove()` | Takes the coupon out of the cart and clears the refusal |

The drawer, the cart page and the checkout then use the hook instead of their own copy. Whether they call it directly or through a component they share is up to you.

## Where the copies are

- `client/src/components/CartDrawer.tsx`
- `client/src/pages/CartPage.tsx`
- `client/src/pages/CheckoutPage.tsx`

## Acceptance criteria

- [ ] `client/src/hooks/useCoupon.ts` exists and exports a hook named `useCoupon`.
- [ ] That hook is the only code that asks the server to check a coupon: no component, page or other hook calls `validateCoupon` (the function of `client/src/api/cart.ts`).
- [ ] On the three screens, applying a valid code shows it as applied; a refused code shows the server's reason under the field, announced as an alert; **Remove** brings the field back, empty.
- [ ] An empty code shows "Enter a coupon code" without asking the server.
- [ ] A code applied on one screen is the coupon of the other two.
- [ ] Every existing test still passes. No behavior changes.

## Environment

- CartWorks 1.0

## Activity

**Daniel Reyes** · Nov 26, 2026 09:50
> Fine by me, as long as the weekend sale does not notice. WELCOME10 and COZY15 are the two codes customers use most; try both before you send it.
