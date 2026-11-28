# CW-104: After signing in, the customer lands on the home page instead of the checkout

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | High |
| Reporter | Nora Whitfield (Store operations) |
| Track | Front-end |
| Affects version | 1.0 |
| Component | Client (sign in, protected pages) |
| Labels | `sign-in`, `checkout`, `navigation` |
| Sprint | CW Sprint 1 |
| Created | Nov 25, 2026 11:20 |

## Description

Our numbers show a lot of customers who reach the sign-in screen from the checkout and never finish the order. I followed the path myself and I think I know why.

As a guest, I fill the cart and click **Checkout**. The shop asks me to sign in, with a note: "Sign in to finish your order. You will go straight back to checkout, and your cart stays as it is." I sign in, and I am on the **home page**. The cart is still there, in the button at the top, but nothing tells me so. It looks like the order was lost.

The same happens with a link to an order from one of our e-mails: I open it, sign in, and land on the home page instead of the order.

## Steps to reproduce

1. Without signing in, add any product to the cart and open the cart page.
2. Click **Checkout**. The sign-in screen opens, with the note about going back to checkout.
3. Sign in as `maya.thompson@example.com` with the password `cartworks-demo`.

## Expected result

- The checkout opens, with the cart as it was.

## Actual result

- The home page opens.

## Acceptance criteria

- [ ] A guest sent to sign in from the checkout lands on the checkout after signing in, with the cart intact.
- [ ] A guest sent to sign in from any page that needs an account (my orders, one order, the account, the store admin) lands on that page.
- [ ] A visitor who opened the sign-in screen on their own (the **Sign in** link) lands on the shop.
- [ ] Pressing Back after signing in does not show the sign-in screen again.

## Environment

- CartWorks 1.0
- Any browser

## Activity

**Leo Marchetti** · Nov 25, 2026 11:50
> This matches what customers tell me: "I logged in and my order was gone". It was not gone, they just did not know where to click.
