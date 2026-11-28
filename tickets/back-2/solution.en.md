# Solution: Split in whole cents and give the rest a home

**Root cause.** `installments` in `server/src/money.ts` made every payment `Math.round(totalCents / 4)`. Rounding each part separately does not keep the sum: the fractions that are rounded away (or added) four times are simply lost. A total of 7329 gives four payments of 1832, one cent short; a total of 7331 gives four of 1833, one cent over.

## Step by step

1. **Reproduce it.** Quote one teapot: total 7329, payments 1832 × 4.
2. **Find where payments are made.** The quote (`server/src/pricing.ts`) and the order both call `installments(totalCents, placedOn)` in `server/src/money.ts`.
3. **Do the division with integers** and place the remainder explicitly:

   ```ts
   export function installments(totalCents: number, placedOn: string): InstallmentPlan[] {
     const each = Math.floor(totalCents / INSTALLMENTS);
     const left = totalCents - each * INSTALLMENTS;
     return Array.from({ length: INSTALLMENTS }, (_, index) => ({
       sequence: index + 1,
       dueOn: addDays(placedOn, index * INSTALLMENT_INTERVAL_DAYS),
       amountCents: index === 0 ? each + left : each,
     }));
   }
   ```

   `each` is the floor, so `left` is 0, 1, 2 or 3 cents, and the four amounts add up to `4 * each + left = totalCents` by construction.
4. **Check the edges.** 20000 gives 5000 × 4; 7329 gives 1833, 1832, 1832, 1832; 1 gives 1, 0, 0, 0.

Nothing else changes: the dates were right, and the quote and the order pick up the new amounts because they use this function.

The reference also adds a regression test, `server/src/installmentsSum.test.ts`: the payments add up for a list of totals, the cents left over are on the first payment, and a quote and a stored order of one teapot both add up to 7329.

Then run `npm test`, quote the teapot again, and move the card to **In QA**. Orders stored before the fix keep the payments they were created with; `npm run db:reset` builds the sample shop again with the right ones.
