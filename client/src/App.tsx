import { useEffect } from 'react';
import { Route, Routes } from 'react-router';
import { onSessionEnded } from './api/http.ts';
import { Layout } from './components/Layout.tsx';
import { RequireAuth, RequireRole } from './components/RequireAuth.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { CartPage } from './pages/CartPage.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { OrderPage } from './pages/OrderPage.tsx';
import { OrdersPage } from './pages/OrdersPage.tsx';
import { ProductPage } from './pages/ProductPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { ShopPage } from './pages/ShopPage.tsx';
import { SignInPage } from './pages/SignInPage.tsx';
import { useAppDispatch, useAppSelector } from './store/hooks.ts';
import { loadSession, signedOut } from './store/sessionSlice.ts';

export function App() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((state) => state.session.status);
  // Once, when the shop opens: ask the server who is signed in.
  useEffect(() => {
    if (status === 'unknown') {
      void dispatch(loadSession());
    }
  }, [dispatch, status]);

  // The session ended on the server while the shop was open: the header stops showing the
  // customer, and a screen that needs an account asks to sign in and comes back.
  useEffect(() => onSessionEnded(() => dispatch(signedOut())), [dispatch]);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<ShopPage />} />
        <Route path="products/:slug" element={<ProductPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="signin" element={<SignInPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route element={<RequireAuth />}>
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderPage />} />
          <Route path="account" element={<AccountPage />} />
          <Route element={<RequireRole roles={['staff', 'owner']} />}>
            <Route path="admin/:tab?" element={<AdminPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
