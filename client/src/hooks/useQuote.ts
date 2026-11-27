import { useEffect } from 'react';
import { quoteCart, toCartLines } from '../api/cart.ts';
import { ApiError } from '../api/http.ts';
import type { Quote } from '../api/types.ts';
import { couponSet } from '../store/cartSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { selectCartItems, selectCouponCode } from '../store/selectors.ts';
import { useResource } from './useResource.ts';

/**
 * What the cart costs, asked to the server every time the cart or its coupon changes: the prices,
 * the discount, the shipping, the tax and the four payments are never worked out in the browser.
 */
export function useQuote(): { quote: Quote | undefined; error: string | undefined; loading: boolean } {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const couponCode = useAppSelector(selectCouponCode);
  const lines = toCartLines(items);
  const { data, error, loading } = useResource(
    JSON.stringify([lines, couponCode]),
    (signal) => (lines.length === 0 ? Promise.resolve(undefined) : quoteCart(lines, couponCode, signal)),
    { keepPrevious: true },
  );

  // A coupon the server stopped accepting for this cart (it expired, the cart fell below its minimum) leaves the cart.
  const refusedCoupon = error instanceof ApiError && error.fields.couponCode !== undefined;
  useEffect(() => {
    if (refusedCoupon) {
      dispatch(couponSet(null));
    }
  }, [dispatch, refusedCoupon]);

  const message = error instanceof ApiError ? (error.fields.items ?? undefined) : undefined;
  return { quote: lines.length === 0 ? undefined : data, error: error && !refusedCoupon ? (message ?? 'The totals could not be loaded.') : undefined, loading };
}
