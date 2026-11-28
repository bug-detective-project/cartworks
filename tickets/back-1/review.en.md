# Code review: CW-201, one rule, three doors

The rule was written once and correctly, and three copies of the code around it forgot to ask it the right question. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- `applyCoupon` is a pure function: it decides from what it is given. Whether the customer used the coupon before is something only the database knows, so the caller has to bring it, as `previousUses`.
- That argument was optional. Leaving it out was not an error anywhere: not for the compiler, not at run time.
- The code that calls the rule was copied into three routes. A copy made before `previousUses` mattered was pasted twice more, and the omission went with it.
- The screens made it look fine: the cart page asks the first route, the checkout the second and the third, and all three agreed with each other.

## Why the reference fix is right

- One function prices a cart with its coupon. Checking, quoting and ordering cannot disagree, because they run the same code.
- The earlier uses are counted where the customer and the database are both at hand, and canceled orders are left out, so a canceled order gives the coupon back.
- `previousUses` is required now. The mistake that caused this bug no longer compiles.
- A guest has no orders: zero uses, by definition and not by accident.
- The customer's row is locked while an order with a coupon is placed, so two orders sent together are counted one after the other.

## Compare with your fix

- Did you fix the route in the ticket's `curl` and stop? The cart page now refuses, and `POST /api/orders` still gives the discount to anyone who calls it directly, or who applied the code before signing in. Check the three.
- Did you add the count to each of the three copies? All three are right today. The next rule about coupons will again be added to two of them.
- Did you count every order with the code, canceled ones included? A customer whose first order was canceled can never use the coupon they were promised.
- Did you count by e-mail, or by the name on the order, instead of the customer's id? Two customers can share a name; an e-mail can change.
- Did you refuse in the client only (hide the field, compare with the order history in the browser)? The API is still open, and the API is what the mobile partner calls.
- Did you make a guest's check fail because there is no customer? Guests apply codes before signing in every day; the order itself needs an account, and that is where the count decides.
