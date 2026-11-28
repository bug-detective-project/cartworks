# CW-206: The shop goes on showing the old price after it is changed in the store admin

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | High |
| Reporter | Daniel Reyes (Owner) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (store admin, product cache) |
| Labels | `api`, `cache`, `products`, `redis` |
| Sprint | CW Sprint 1 |
| Created | Nov 27, 2026 09:30 |

## Description

This morning I lowered the **Cast Iron Teapot** from $62.00 to $59.00 for the weekend. The store admin showed $59.00 at once. The shop kept showing **$62.00**, on the product page and in the lists. I reloaded, opened a private window, tried my phone: $62.00. About five minutes later it changed by itself.

The same happens with stock, and when I hide a product: it stays in the shop for a few minutes after I unchecked "Show in the shop".

The strange part is that the cart was right from the first second: with the teapot in the cart, the subtotal said $59.00 while the product page next to it said $62.00.

On a sale day I change twenty prices at nine o'clock sharp. I cannot have the shop five minutes behind me, and showing one price on the page and another in the cart.

## Steps to reproduce

1. Open **Cast Iron Teapot** in the shop: $62.00.
2. In another window, sign in as `nora@alderandfinch.example` (password `cartworks-demo`), open **Admin**, **Products**, edit the teapot and save a new price.
3. Reload the product page in the first window.

Or, in the VS Code terminal, with the app running (the teapot's id comes from the first answer):

```sh
curl http://localhost:3001/api/products/cast-iron-teapot
curl -c jar -H 'Content-Type: application/json' -d '{"email":"nora@alderandfinch.example","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -X PATCH -H 'Content-Type: application/json' -d '{"priceCents":5900}' http://localhost:3001/api/admin/products/14
curl http://localhost:3001/api/products/cast-iron-teapot
```

## Expected result

- The last request, and the shop, show `5900`.

## Actual result

- They show `6200` for up to five minutes.

## Acceptance criteria

- [ ] After the team changes a product in the store admin, the product page shows the new price, stock and name on the very next read.
- [ ] Every listing that includes the product shows it too: the whole shop, a department, a search, any order and any filter.
- [ ] A product the team hides leaves the shop at once; shown again, it is back at once.
- [ ] The shop still does not ask the database for every visit: reads that nothing changed between keep coming from the cache.

## Environment

- CartWorks 1.0
- Any browser; also with curl

## Activity

**Nora Whitfield** · Nov 27, 2026 09:55
> When an order takes the last units of something, the shop shows "Sold out" right away. So the shop can be told. Editing a product just does not tell it.
