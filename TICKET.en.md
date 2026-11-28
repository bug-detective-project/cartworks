# CW-105: A ZIP code the shop does not deliver to gives no error at the checkout

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | High |
| Reporter | Leo Marchetti (Customer support) |
| Track | Front-end |
| Affects version | 1.0 |
| Component | Client (checkout form) |
| Labels | `checkout`, `forms`, `validation` |
| Sprint | CW Sprint 1 |
| Created | Nov 25, 2026 15:30 |

## Description

A customer from Anchorage called us: she filled in the checkout, clicked **Place order**, and nothing happened. No message, no red field, no order. She clicked eleven times, then phoned.

We ship by ground inside the contiguous United States, so we do not deliver to Alaska, Hawaii or Puerto Rico. The shop is supposed to say so on the ZIP code field: "We don't deliver to ZIP code 99501 yet. Check the code or use another address."

I looked at the network tab while she was on the phone. The server does refuse the order, and its answer has that sentence in it. The screen just does not show it.

A ZIP code with the wrong shape (four digits, letters) is caught before anything is sent and shows "Enter a 5-digit ZIP code" under the field. That part works.

## Steps to reproduce

1. Sign in as `maya.thompson@example.com` (password `cartworks-demo`), add a product to the cart and open the checkout.
2. Change the ZIP code to `99501`.
3. Click **Place order**.

The answer of the server, from the VS Code terminal (signed in with a cookie jar; use a product id from `curl http://localhost:3001/api/products`):

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -H 'Content-Type: application/json' -d '{"items":[{"productId":7,"quantity":1}],"paymentPlan":"full","address":{"name":"Maya Thompson","street":"214 Haywood Rd","unit":null,"city":"Asheville","state":"NC","zip":"99501"}}' http://localhost:3001/api/orders
```

## Expected result

- The ZIP code field is marked and shows, under it: "We don't deliver to ZIP code 99501 yet. Check the code or use another address."
- The customer stays at the checkout with everything they typed, corrects the ZIP code and places the order.

## Actual result

- Nothing changes on the screen. The order is not placed and no reason is shown.

## Acceptance criteria

- [ ] When the server refuses a field of the address, its message shows under that field, and the field is announced as invalid to a screen reader.
- [ ] This holds for the ZIP code and for every other field of the address (name, street, city, state).
- [ ] After correcting the field, **Place order** works.
- [ ] The order is still sent to the server with the field names of the contract (`zip`, not another name).

## Environment

- CartWorks 1.0
- Any browser

## Activity

**Nora Whitfield** · Nov 25, 2026 16:05
> The saved addresses on the account page show this same kind of server error under the right field. Whatever the checkout does differently, that is where I would look.
