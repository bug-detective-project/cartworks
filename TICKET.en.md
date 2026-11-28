# CW-210: Build the request for a return

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Story |
| Status | To Do |
| Priority | High |
| Reporter | Leo Marchetti (Customer support) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (orders, returns) |
| Labels | `api`, `returns`, `orders`, `endpoint` |
| Sprint | CW Sprint 1 |
| Created | Nov 27, 2026 16:40 |

## Description

Customers ask to return items by e-mail. I copy each case into a spreadsheet, work out the refund by hand and tell Nora.

The screens for it are ready: the **Request a return** button on a delivered order, the dialog where the customer picks the items, and the team's decision in the store admin. The button answers "Not found": the request itself was never built on the server.

Please build it. Daniel and I wrote down what we agreed, below. It is short, and I am sure it does not cover every case. Where it says nothing, do what a shop would expect and what the rest of the API already does.

## What is already there

- The contract describes the operation: `requestReturn`, `POST /api/orders/{id}/returns`, in `server/openapi.yaml`, with its body, its answer and its statuses (201, 401, 404, 409, 422). The site already calls it (`client/src/api/orders.ts`).
- The tables and their entities exist: `ReturnRequest` and `ReturnItem` (`server/src/entities/`). The sample shop has two requests. `returnView`, in `server/src/orders.ts`, is the shape of the answer.
- `server/src/returns.ts` has `refundCents(item, returned)`: what the shop gives back for some units of one line of an order.
- An order already says what is free to return: `heldByReturns(order)`, in `server/src/orders.ts`, counts the units that requests hold, and each item of an order answers its `returnableQuantity`.
- The team's side is built: `PATCH /api/admin/returns/:id` approves or refuses a request (`server/src/routes/admin.ts`). An approval puts the units back in stock.
- `server/src/clock.ts` has `today()` and `daysBetween`; `server/src/errors.ts` has the errors the routes throw.

## The specification

1. **Who asks.** The customer who placed the order, signed in.
2. **When.** After the order is delivered, for 30 days counted from the delivery, the 30th day included.
3. **What.** One or more items of the order, each with a quantity, and a reason.
4. **The refund.** For each item, what `refundCents` says: the price of the units, less the part of the coupon those units carried, plus the tax on the result. Shipping is not given back. The requests of an order never promise, together, more than the customer paid for its goods (the subtotal, less the discount, plus the tax).
5. **Then.** The request waits for the team (`requested`). The team approves or refuses it in the store admin.

| Case | Answer |
| --- | --- |
| Nobody is signed in | **401** |
| The order is not this customer's (the shop's team included) | **404**, as for an order that does not exist |
| The order was not delivered yet | **409**, with an `error` the customer can read |
| More than 30 days since the delivery | **409**, with an `error` that says the 30 days |
| Otherwise | **201**, the request: `status` `requested`, `requestedOn` today, `decidedOn` null, its `items` and its `refundCents` |

An example of the refund: Maya's order of today has two cups of $22.00 and the coupon WELCOME10. Once it is delivered, one cup gives back **$21.19**: $22.00, less $2.20 of the coupon, plus $1.39 of tax.

## Steps to check

In the sample shop, Maya's **Wool Throw Blanket** (order 4, item 5) was delivered 20 days ago. In the VS Code terminal, with the app running:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar http://localhost:3001/api/orders/4
curl -i -b jar -H 'Content-Type: application/json' -d '{"items":[{"orderItemId":5,"quantity":1}],"reason":"Not what I expected"}' http://localhost:3001/api/orders/4/returns
```

Or sign in as `maya.thompson@example.com` (password `cartworks-demo`), open **My orders**, the order with the blanket, and click **Request a return**. Then sign in as `nora@alderandfinch.example` and decide it in **Admin**.

`npm run db:reset` brings the sample shop back whenever you want to try again.

## Acceptance criteria

- [ ] `POST /api/orders/:id/returns` creates the request, as the contract describes it, for the customer of a delivered order inside the 30 days.
- [ ] The order then shows the request, and the units asked for are no longer free to return. The team can approve or refuse it in the store admin, as it does with the requests of the sample shop.
- [ ] Each case of the table gets its answer.
- [ ] The refund follows the specification, coupon included ($21.19 for one cup of Maya's order of today), and the requests of an order never add up to more than was paid for its goods.
- [ ] A request the shop cannot accept is refused, with 409 or 422, and creates nothing. The specification does not list every one of these.
- [ ] The **Request a return** button works on the order page.

## Environment

- CartWorks 1.0

## Activity

**Nora Whitfield** · Nov 27, 2026 17:05
> Good cases to try in the sample shop: Maya's teapot was delivered 41 days ago, Jordan's plates are still on their way, and Hannah's Dutch oven already has a request waiting for me.

**Daniel Reyes** · Nov 27, 2026 17:20
> Last month a customer e-mailed twice about the same cup and almost got two refunds. Whatever we build should not make that easier.
