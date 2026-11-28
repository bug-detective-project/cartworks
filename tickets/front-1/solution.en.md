# Solution: One selector counts the cart

**Root cause.** The header works out its own number: `useAppSelector(selectCartItems).length`. That is how many **lines** the cart has. The drawer and the cart page read `selectCartCount`, which adds up the **quantities** of the lines. With one unit per line the two are the same, which is why nobody noticed.

## Step by step

1. **Reproduce it.** Add **Stoneware Cup & Saucer** twice from the shop: the button says 1, the drawer says "(2 items)".
2. **Find the three numbers.** `Header.tsx`, `CartDrawer.tsx` and `CartPage.tsx` each show a count.
3. **Compare their sources.** The drawer and the page use `selectCartCount` from `client/src/store/selectors.ts`; the header uses the length of `selectCartItems`.
4. **Use the selector in the header too:**

   ```tsx
   import { selectCartCount } from '../store/selectors.ts';

   const count = useAppSelector(selectCartCount);
   ```

   The button's text and its accessible name ("Cart, 2 items") both come from `count`, so both are fixed.

The reference also adds a regression test, `client/src/components/Header.count.test.tsx`: a cart of four units on three lines reads 4 in the header, the header agrees with the cart page, and a quantity that grows on an existing line is counted.

Then run `npm test`, try the shop again, and move the card to **In QA**.
