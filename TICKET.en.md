# CW-202: The four payments of Pay in 4 do not add up to the total of the order

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | High |
| Reporter | Nora Whitfield (Store operations) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (payments) |
| Labels | `api`, `pay-in-4`, `money` |
| Sprint | CW Sprint 1 |
| Created | Nov 24, 2026 08:50 |

## Description

A customer who bought a teapot with **Pay in 4** added up her four payments and wrote to us: the order says **$73.29** and the schedule is four payments of **$18.32**, which is **$73.28**. She asked which of the two numbers we will charge.

I went through this month's orders paid in four. Most are off by one cent, a few by two, and some are a cent **over** the total. The ones whose total divides exactly by four are right.

Accounting closes the month by matching what was charged against the totals of the orders. Every one of these has to be explained by hand.

The rule we agreed on when we launched Pay in 4: four payments, two weeks apart, the first on the day of the order. When the total does not divide by four, the cents left over go on the **first** payment and the other three are equal.

## Steps to reproduce

1. Add one **Cast Iron Teapot** to the cart and open the checkout (sign in as `jordan.blake@example.com`, password `cartworks-demo`).
2. Choose **Pay in 4** and read the four amounts and the total.

Or, in the VS Code terminal, with the app running (the teapot's id comes from `curl http://localhost:3001/api/products/cast-iron-teapot`):

```sh
curl -H 'Content-Type: application/json' -d '{"items":[{"productId":14,"quantity":1}]}' http://localhost:3001/api/cart/quote
```

## Expected result

- Total `7329` cents; payments of `1833`, `1832`, `1832` and `1832`.

## Actual result

- Total `7329` cents; four payments of `1832`, which add up to `7328`.

## Acceptance criteria

- [ ] The four payments always add up to the total of the order, to the cent, in the quote and in the stored order.
- [ ] The last three payments are equal, and the first carries the cents left over (never more than 3 cents above the others).
- [ ] A total that divides by four gives four equal payments, as today.
- [ ] Amounts stay whole cents: no fractions.
- [ ] The due dates do not change: the day of the order and every two weeks after it.

## Environment

- CartWorks 1.0
- Any browser; also with curl

## Activity

**Daniel Reyes** · Nov 24, 2026 09:20
> A total of 1 cent would be payments of 1, 0, 0 and 0. Nobody will ever order that, but it tells you which way the rule goes.
