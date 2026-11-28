import { useCallback, useState } from 'react';
import { toCartLines, validateCoupon } from '../api/cart.ts';
import { ApiError } from '../api/http.ts';
import { couponSet } from '../store/cartSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { selectCartItems, selectCouponCode } from '../store/selectors.ts';

export interface CouponControl {
  /** The coupon of the cart, or null. */
  code: string | null;
  /** Why the last code tried was refused, for the field. */
  error: string | null;
  pending: boolean;
  apply: (code: string) => Promise<void>;
  remove: () => void;
}

/**
 * The coupon of the cart, for every screen that shows it (the drawer, the cart page, the checkout).
 * A code is kept only after the server accepts it for this cart; a refused one changes nothing and
 * leaves the reason in `error`. The discount itself always comes from the server's quote.
 */
export function useCoupon(): CouponControl {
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
