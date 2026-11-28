import { useEffect } from 'react';
import { quoteCart, toCartLines } from '../api/cart.ts';
import { ApiError } from '../api/http.ts';
import type { Quote } from '../api/types.ts';
import { formatMoney } from '../format.ts';
import { couponSet, repriced } from '../store/cartSlice.ts';
import type { CartItem } from '../store/cartSlice.ts';
import { useAppDispatch, useAppSelector } from '../store/hooks.ts';
import { noticed } from '../store/noticesSlice.ts';
import { selectCartItems, selectCouponCode } from '../store/selectors.ts';
import { useResource } from './useResource.ts';

/**
 * What the cart costs, asked to the server every time the cart or its coupon changes: the prices,
 * the discount, the shipping, the tax and the four payments are never worked out in the browser.
 * When the answer differs from what the cart holds (a price the shop changed, a coupon it stopped
 * accepting), the cart follows the server and a notice says what changed.
 */
export function useQuote(): { quote: Quote | undefined; error: string | undefined; loading: boolean; reload: () => void; gone: CartItem[] } {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const couponCode = useAppSelector(selectCouponCode);
  const lines = toCartLines(items);
  const { data, error, loading, reload } = useResource(
    JSON.stringify([lines, couponCode]),
    (signal) => (lines.length === 0 ? Promise.resolve(undefined) : quoteCart(lines, couponCode, signal)),
    { keepPrevious: true },
  );

  // A coupon the server stopped accepting for this cart (it expired, the cart fell below its
  // minimum, this customer already used it) leaves the cart, and the customer is told why.
  const refusal = error instanceof ApiError ? error.fields.couponCode : undefined;
  useEffect(() => {
    if (refusal !== undefined && couponCode) {
      dispatch(noticed(`${couponCode} was removed from your order: ${refusal}`));
      dispatch(couponSet(null));
    }
  }, [dispatch, refusal, couponCode]);

  // The cart keeps the price of when a product was added; the shop may have changed it since.
  useEffect(() => {
    const changed = (data?.lines ?? []).filter((line) => {
      const held = items.find((item) => item.productId === line.productId && item.color === line.color);
      return held !== undefined && (held.unitPriceCents !== line.unitPriceCents || held.name !== line.name);
    });
    if (changed.length === 0) {
      return;
    }
    for (const line of changed) {
      const held = items.find((item) => item.productId === line.productId && item.color === line.color)!;
      if (held.unitPriceCents !== line.unitPriceCents) {
        dispatch(noticed(`The price of ${line.name} changed from ${formatMoney(held.unitPriceCents)} to ${formatMoney(line.unitPriceCents)}.`));
      }
    }
    dispatch(repriced(changed));
  }, [dispatch, data, items]);

  // The lines the server no longer sells (hidden or removed while they sat in the cart), named by
  // their place in the cart. The cart still knows what they are called.
  const fields = error instanceof ApiError ? error.fields : {};
  const gone = items.filter((_item, index) => fields[`items.${index}`] !== undefined);
  const names = gone.map((item) => item.name);
  const message = gone.length > 0
    ? `${names.length === 1 ? `${names[0]} is` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are`} no longer for sale. Remove ${names.length === 1 ? 'it' : 'them'} to continue.`
    : fields.items;
  return {
    quote: lines.length === 0 ? undefined : data,
    error: error && refusal === undefined ? (message ?? 'The totals could not be loaded.') : undefined,
    loading,
    reload,
    gone,
  };
}
