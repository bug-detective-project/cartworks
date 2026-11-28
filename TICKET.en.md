# CW-205: Orders with no items, and stock that goes down for orders that were refused

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | Highest |
| Reporter | Nora Whitfield (Store operations) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (orders, stock) |
| Labels | `api`, `orders`, `stock`, `database` |
| Sprint | CW Sprint 1 |
| Created | Nov 27, 2026 08:15 |

## Description

Two things in the store admin this week that should be impossible:

- Orders in **Processing** with a total, a customer and an address, and **no items**, or fewer items than the total pays for. I cannot ship them and I do not know what the customer wanted.
- The stock of the Dutch oven went down by two although nobody bought any. We counted the shelf: the two are here.

I talked to one of the customers. She had two Dutch ovens and four French presses in her cart. We only had three presses, so the checkout told her "Only 3 left of French Press, 34 oz" and she gave up. That is the right message. But the order I see was created anyway, with the two Dutch ovens in it and no presses, and the two ovens left the stock. She was never charged; for her, there is no order.

Every case I found is a cart where one item had run out by the time of the checkout.

## Steps to reproduce

The sample shop has **3** French presses.

In the VS Code terminal, with the app running (the ids come from `curl http://localhost:3001/api/products`):

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"jordan.blake@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -H 'Content-Type: application/json' -d '{"items":[{"productId":1,"quantity":2},{"productId":13,"quantity":4}],"paymentPlan":"full","address":{"name":"Jordan Blake","street":"502 Merrimon Ave","unit":null,"city":"Asheville","state":"NC","zip":"28804"}}' http://localhost:3001/api/orders
curl -b jar http://localhost:3001/api/orders
```

Then look at the orders in the store admin (`nora@alderandfinch.example`) and at the stock of the Dutch oven in **Products**.

## Expected result

- The second request answers **409** with "Only 3 left of French Press, 34 oz".
- Jordan has the same orders as before, and the stock of the Dutch oven is the same.

## Actual result

- The answer is the same 409, **and** Jordan has a new order with the two Dutch ovens and no presses, and the stock of the Dutch oven is two lower.

## Acceptance criteria

- [ ] When any item of a cart cannot be covered by the stock, no order is stored: no order, no lines, no installments.
- [ ] In that case no stock is taken, of any item of the cart.
- [ ] No order ever exists without its lines.
- [ ] The answer to the customer does not change: 409 with the item that ran out.
- [ ] When two customers order the last units at the same moment, only one of them gets them.
- [ ] An order with everything in stock is stored as today.

## Environment

- CartWorks 1.0
- Any browser; also with curl

## Activity

**Daniel Reyes** · Nov 27, 2026 08:40
> I deleted the empty orders of this week by hand and put the stock back. Please do not make that my Friday routine.
