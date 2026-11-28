# Code review: CW-202, four roundings do not make a sum

Each payment looked right on its own, and the four together were not the order. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- Money in this app is whole cents, so a total often does not divide by four.
- The code divided and rounded each payment by itself. Rounding is a local decision; "the parts add up to the whole" is a global one, and nothing in the code stated it.
- Depending on the fraction, the four payments were a cent short (a quarter of a cent rounded down four times), two cents over (half a cent rounded up four times) or a cent over (three quarters rounded up). The bug looked random, which is why it lasted.

## Why the reference fix is right

- It never rounds. Integer division gives what every payment has, and the remainder is computed and placed on purpose.
- The sum is right by construction, for every total, with no special cases.
- It follows the rule the shop wrote down: the first payment carries the difference. The customer pays the extra cents today, and the three later charges are identical.
- One function serves the quote and the order, so what the customer saw at the checkout is what is stored.

## Compare with your fix

- Did you switch `Math.round` to `Math.floor` or `Math.ceil` for every payment? The error now always goes the same way, up to three cents short or over, and it is still an error.
- Did you put the rest on the **last** payment? The sum is right, and it is not the shop's rule: the acceptance criteria say the first, and the customer agreed to that schedule.
- Did you spread the remainder (one cent on each of the first payments)? The sum is right and the three later payments are no longer equal.
- Did you compute the first payment as `total - 3 * Math.round(total / 4)`? Try a total of 2: three payments of 1 and a first one of -1.
- Did you divide in dollars (`total / 100 / 4`) and convert back? Floating point brings its own cents: stay in integers from start to finish.
- Did you correct the amounts in the screen, where the schedule is shown? The stored order still has the wrong payments, and the stored order is what gets charged.
