# Solution: One hook holds the coupon

**What was wrong with the code.** Nothing the customer could see. `CartDrawer.tsx`, `CartPage.tsx` and `CheckoutPage.tsx` each had the same twenty-odd lines: two pieces of state (the refusal and the pending flag), `applyCoupon`, which reads the form, asks `validateCoupon` and dispatches `couponSet`, and `removeCoupon`. Three copies means three places to change, and three chances to forget one.

## Step by step

1. **Run the tests first** (`npm test`): they are the safety net of a refactoring. They pass now and must pass at every step.
2. **Compare the copies** and write down what they share: the cart's coupon from the store, an error, a pending flag, apply and remove.
3. **Create the hook** with one copy of the logic, free of form events:

   ```ts
   // client/src/hooks/useCoupon.ts
   import { useCallback, useState } from 'react';
   import { toCartLines, validateCoupon } from '../api/cart.ts';
   import { ApiError } from '../api/http.ts';
   import { couponSet } from '../store/cartSlice.ts';
   import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
   import { selectCartItems, selectCouponCode } from '../store/selectors.ts';

   export function useCoupon() {
     const dispatch = useAppDispatch();
     const code = useAppSelector(selectCouponCode);
     const items = useAppSelector(selectCartItems);
     const [error, setError] = useState<string | null>(null);
     const [pending, setPending] = useState(false);

     const apply = useCallback(
       async (typed: string) => {
         const wanted = typed.trim();
         if (wanted === '') {
           setError('Enter a coupon code');
           return;
         }
         setPending(true);
         setError(null);
         try {
           const accepted = await validateCoupon(wanted, toCartLines(items));
           dispatch(couponSet(accepted.code));
         } catch (problem) {
           setError(problem instanceof ApiError ? (problem.fields.code ?? problem.message) : 'The coupon could not be checked. Try again.');
         } finally {
           setPending(false);
         }
       },
       [dispatch, items],
     );

     const remove = useCallback(() => {
       setError(null);
       dispatch(couponSet(null));
     }, [dispatch]);

     return { code, error, pending, apply, remove };
   }
   ```

4. **Switch one screen at a time**, running the tests after each: delete its copy, call `const coupon = useCoupon();`, and read `coupon.code`, `coupon.error` and `coupon.pending` in the markup.
5. **Remove the repeated markup too** (optional, and what the reference does): a `CouponField` component in `client/src/components/CouponField.tsx` uses the hook and renders the field or the applied coupon; the three screens render `<CouponField />`, the cart page and the checkout passing the coupon's description from the quote.
6. **Check that nothing else calls the API**: a search for `validateCoupon(` in `client/src` finds only the hook.

The reference also adds a test of the hook, `client/src/hooks/useCouponShared.test.tsx`: applying, refusing with the server's words, refusing an empty code without a request, removing, and the pending flag.

Then run `npm test`, try WELCOME10 and COZY15 on the three screens, and move the card to **In QA**.
