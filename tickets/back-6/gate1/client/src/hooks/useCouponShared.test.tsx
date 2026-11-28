import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../store/index.ts';
import { CART, SHOP_ROUTES, mockApi } from '../test/mockApi.ts';
import { useCoupon } from './useCoupon.ts';

function setup(couponCode: string | null = null) {
  const api = mockApi(SHOP_ROUTES);
  const store = createAppStore({ cart: { items: CART, couponCode } });
  const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
  return { api, store, ...renderHook(() => useCoupon(), { wrapper }) };
}

describe('the coupon of the cart', () => {
  it('applies a code the server accepts and keeps it in the cart, in capital letters', async () => {
    const { result, store, api } = setup();
    expect(result.current.code).toBeNull();
    await act(() => result.current.apply(' welcome10 '));
    expect(result.current).toMatchObject({ code: 'WELCOME10', error: null, pending: false });
    expect(store.getState().cart.couponCode).toBe('WELCOME10');
    expect(api.sent('POST /api/coupons/validate')[0]!.body).toEqual({
      code: 'welcome10',
      items: [
        { productId: 1, quantity: 1, color: 'Persimmon' },
        { productId: 7, quantity: 2, color: 'Lagoon' },
        { productId: 20, quantity: 1, color: null },
      ],
    });
  });

  it('removes it', async () => {
    const { result, store } = setup('WELCOME10');
    expect(result.current.code).toBe('WELCOME10');
    act(() => result.current.remove());
    expect(result.current.code).toBeNull();
    expect(store.getState().cart.couponCode).toBeNull();
  });

  it('keeps the previous coupon when a new code is refused, and says why', async () => {
    const { result, store } = setup('WELCOME10');
    await act(() => result.current.apply('NOPE'));
    expect(result.current).toMatchObject({ code: 'WELCOME10', error: 'This coupon does not exist.' });
    expect(store.getState().cart.couponCode).toBe('WELCOME10');
  });

  it('forgets the error on the next try', async () => {
    const { result } = setup();
    await act(() => result.current.apply('NOPE'));
    expect(result.current.error).toBe('This coupon does not exist.');
    await act(() => result.current.apply('COZY15'));
    expect(result.current).toMatchObject({ code: 'COZY15', error: null });
  });

  it('asks nothing of the server for an empty code', async () => {
    const { result, api } = setup();
    await act(() => result.current.apply('   '));
    expect(result.current.error).toBe('Enter a coupon code');
    expect(api.sent('POST /api/coupons/validate')).toHaveLength(0);
  });

  it('is pending while the server answers', async () => {
    const { result } = setup();
    let applying: Promise<void>;
    act(() => {
      applying = result.current.apply('WELCOME10');
    });
    await waitFor(() => expect(result.current.pending).toBe(true));
    await act(() => applying);
    expect(result.current.pending).toBe(false);
  });
});
