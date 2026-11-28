import { Navigate, Outlet, useLocation } from 'react-router';
import type { Role } from '../api/types.ts';
import { NotFoundPage } from '../pages/NotFoundPage.tsx';
import { useAppSelector } from '../store/hooks.ts';

/** Where the visitor was going when the shop asked them to sign in. The sign-in screen sends them back there. */
export interface SignInState {
  from?: string;
}

/**
 * Screens for signed-in customers only. A guest goes to the sign-in screen, which is told where
 * they were heading. Nothing shows until the server said who is signed in: a customer who reloads
 * the checkout is not thrown to the sign-in screen for an instant.
 */
export function RequireAuth() {
  const { user, status } = useAppSelector((state) => state.session);
  const location = useLocation();
  if (status === 'unknown') {
    return null;
  }
  if (!user) {
    return <Navigate to="/signin" replace state={{ from: `${location.pathname}${location.search}` } satisfies SignInState} />;
  }
  return <Outlet />;
}

/** Inside RequireAuth: screens of the shop's team. To anyone else the address does not exist. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const user = useAppSelector((state) => state.session.user);
  return user && roles.includes(user.role) ? <Outlet /> : <NotFoundPage />;
}
