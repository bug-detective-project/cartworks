# CW-101: The cart button in the header and the cart page show different numbers

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | Medium |
| Reporter | Leo Marchetti (Customer support) |
| Track | Front-end |
| Affects version | 1.0 |
| Component | Client (header, cart) |
| Labels | `cart`, `header`, `state` |
| Sprint | CW Sprint 1 |
| Created | Nov 24, 2026 09:40 |

## Description

A customer sent us a screenshot this morning. She had one Dutch oven and two cups in her cart. The cart page said **3 items**. The black cart button at the top of the same page said **2**.

I tried it myself and got the same. With one unit of each product the two numbers agree; as soon as a product has a quantity of two or more, the button at the top shows less than the page. The drawer that opens from that button says "(3 items)", like the page.

Customers read the button as "how many things am I buying". Two of them asked support whether an item had been dropped from their order.

## Steps to reproduce

1. Open the shop and click **Add** on **Stoneware Cup & Saucer** twice.
2. Look at the cart button in the header.
3. Click it: the drawer opens. Read its title.
4. Click **View cart** and read the line under "Your cart".

## Expected result

- The button says **2** (its accessible name is "Cart, 2 items").
- The drawer says "Your cart (2 items)" and the cart page says "2 items".

## Actual result

- The button says **1** ("Cart, 1 item").
- The drawer and the cart page say 2 items.

## Acceptance criteria

- [ ] The header, the drawer and the cart page always show the same number for the same cart.
- [ ] The number is how many units are in the cart: two cups and one pot are 3.
- [ ] The header follows the cart at once when a quantity changes on the cart page.
- [ ] One unit reads "1 item"; an empty cart reads "0 items".

## Environment

- CartWorks 1.0
- Any browser

## Activity

**Nora Whitfield** · Nov 24, 2026 10:15
> Confirmed on my side too. The orders themselves are right: the quantities, the totals and the stock all match what the customer bought. It is only the number on the button.
