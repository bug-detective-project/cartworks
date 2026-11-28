# CW-102: With the shop open in two tabs, one tab erases what the other added

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | High |
| Reporter | Leo Marchetti (Customer support) |
| Track | Front-end |
| Affects version | 1.0 |
| Component | Client (cart, browser storage) |
| Labels | `cart`, `storage`, `tabs` |
| Sprint | CW Sprint 1 |
| Created | Nov 24, 2026 14:05 |

## Description

Three customers this week wrote that an item "disappeared" from their cart before they paid. All three had the shop open in more than one tab: they compare two products side by side, add one in each tab, and go to the checkout.

I can reproduce it every time. Open the shop in two tabs. Add a Dutch oven in the first tab. Go to the second tab, without reloading it, and add a cup. Now the cart has only the cup: the Dutch oven is gone, in both tabs after a reload.

The second tab also never notices what the first one did: its cart button stays at 0 until the page is reloaded.

## Steps to reproduce

1. Open the shop in two tabs of the same browser window.
2. In the first tab, click **Add** on **Enameled Dutch Oven, 5.5 qt**. Its cart button says 1.
3. Switch to the second tab. Do not reload. Its cart button still says 0.
4. In the second tab, click **Add** on **Stoneware Cup & Saucer**.
5. Open the cart page in either tab (reload it if it was already open).

## Expected result

- In step 3, the second tab already shows 1 in the cart button.
- In step 5, the cart has both the Dutch oven and the cup.

## Actual result

- In step 3, the second tab shows 0.
- In step 5, the cart has only the cup.

## Acceptance criteria

- [ ] An item added in one tab is still in the cart after another tab, open before it, adds a different item.
- [ ] A tab shows what another tab added or removed without a reload: the cart button, the drawer and the cart page.
- [ ] A tab follows another tab that emptied the cart.
- [ ] One tab alone keeps working as today: the cart survives a reload.

## Environment

- CartWorks 1.0
- Any browser, two tabs or two windows of the same profile

## Activity

**Nora Whitfield** · Nov 24, 2026 14:40
> I checked two of those orders. What was paid matches the cart they ended up with, so nothing was charged wrong; they just bought less than they meant to. The cart is kept in the browser, not on our server, so there is nothing for me to look at on my side.
