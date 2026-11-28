# CW-203: Changing the number in the address of an order shows another customer's order

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | Highest |
| Reporter | Leo Marchetti (Customer support) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (orders) |
| Labels | `api`, `orders`, `privacy` |
| Sprint | CW Sprint 1 |
| Created | Nov 26, 2026 10:05 |

## Description

A customer wrote to support, worried. She was looking at her order, at an address that ends in `/orders/7`. Out of curiosity she changed the 7 to a 6 and the shop showed her an order that is not hers: another person's **name, home address, e-mail and everything they bought**.

I checked with two sample accounts and it is true for any number. Any customer who is signed in can read any order of the shop by counting.

The list on **My orders** is right: each customer sees only their own. It is the page of one order that opens for anybody.

This has to be closed before anything else this week.

## Steps to reproduce

1. Sign in as `jordan.blake@example.com` (password `cartworks-demo`).
2. Open **My orders** and click an order. Look at the number at the end of the address.
3. Change that number in the address bar to a lower one and press Enter. Try a few.

Or, in the VS Code terminal, with the app running:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"jordan.blake@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar http://localhost:3001/api/orders/1
```

## Expected result

- An order that is not Jordan's answers **404** `{ "error": "Order not found" }`, the same answer as for a number no order has, and the page says "Order not found".

## Actual result

- The order of another customer is returned and shown, with their name, e-mail and address.

## Acceptance criteria

- [ ] `GET /api/orders/:id` answers 404 "Order not found" to a customer for any order that is not their own.
- [ ] That answer is identical to the one for an order that does not exist: it does not reveal which numbers are taken.
- [ ] A customer still opens each of their own orders.
- [ ] The shop's team (staff and owner) still opens any order: the store admin links to this page.
- [ ] Without a session, the answer is still 401.

## Environment

- CartWorks 1.0
- Any browser; also with curl

## Activity

**Daniel Reyes** · Nov 26, 2026 10:20
> Nora and I open customers' orders from the store admin all day, through this same page. Whatever you change, we still need that.
