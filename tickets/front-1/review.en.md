# Code review: CW-101, one question, one answer

"How many things are in the cart?" was answered in two places, in two ways. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- The cart lives in the Redux store as a list of lines, each with a quantity.
- `selectCartCount` already says how to count it: the sum of the quantities. The drawer and the cart page use it.
- The header did not use it. It read the list and took its length, which counts lines. The two agree only while every line has one unit.

## Why the reference fix is right

- The header asks the same selector as everyone else. There is one definition of "the size of the cart", and it is in the store, next to the cart.
- Nothing is computed in the component, so the next screen that needs the number has an obvious place to get it.
- The accessible name of the button comes from the same value: a screen reader hears the number a sighted customer sees.

## Compare with your fix

- Did you sum the quantities inside `Header.tsx` with a `reduce`? The number is right today, and the rule now lives in two places again. The next change to how the cart is counted has to remember both.
- Did you change `selectCartItems` or the reducer so that each unit becomes its own line? The header's length would then be right, and the cart page, the drawer, the quote and the order would all see a different cart.
- Did you fix the text of the button and leave `aria-label` with the old value, or the other way round? Both must say the same number.
- Did you make the drawer and the cart page count lines instead, so the three agree on the smaller number? They agree, and they are all wrong: the customer is buying three things.
