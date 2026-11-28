import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_ROUTES, CART, MAYA, refusal } from './test/mockApi.ts';
import type { MockRequest } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

/** A server where Maya is a guest until she signs in with the right password. */
function server() {
  let signedIn = false;
  return {
    ...ACCOUNT_ROUTES,
    'GET /api/me': () => (signedIn ? MAYA : refusal(401, 'Sign in to continue')),
    'POST /api/auth/signin': (request: MockRequest) => {
      const { password } = request.body as { password: string };
      if (password !== 'cartworks-demo') {
        return refusal(401, 'Wrong email or password');
      }
      signedIn = true;
      return MAYA;
    },
    'POST /api/auth/register': (request: MockRequest) => {
      const { email, name } = request.body as { email: string; name: string };
      if (email === MAYA.email) {
        return refusal(409, 'Check the highlighted fields', { email: 'An account with this email already exists' });
      }
      signedIn = true;
      return new Response(JSON.stringify({ ...MAYA, id: 9, email, name }), { status: 201 });
    },
  };
}

const fill = async (user: Awaited<ReturnType<typeof renderApp>>['user'], email: string, password: string) => {
  await user.type(screen.getByRole('textbox', { name: 'Email' }), email);
  await user.type(screen.getByLabelText('Password'), password);
};

describe('signing in', () => {
  it('signs in and goes back to where the guest was going', async () => {
    const { user, store, api } = await renderApp('/checkout', { cart: CART, routes: server() });
    // The guest is sent to the sign-in screen, which knows where they were going.
    expect(await screen.findByText(/You will go straight back to checkout/)).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/signin');
    await fill(user, MAYA.email, 'cartworks-demo');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/checkout');
    expect(api.sent('POST /api/auth/signin')[0]!.body).toEqual({ email: MAYA.email, password: 'cartworks-demo' });
    // The cart survives signing in.
    expect(store.getState().cart.items).toEqual(CART);
    expect(screen.getByRole('button', { name: 'Cart, 4 items' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Your account, Maya' })).toBeInTheDocument();
  });

  it('goes to the shop when there was no destination', async () => {
    const { user } = await renderApp('/signin', { routes: server() });
    expect(screen.queryByText(/You will go straight back to checkout/)).toBeNull();
    await fill(user, MAYA.email, 'cartworks-demo');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('link', { name: 'Your account, Maya' })).toBeInTheDocument();
    // The header knows who signed in a moment before the navigation to the shop is applied.
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/));
  });

  it('shows the server\'s message for a wrong password, and keeps the email typed', async () => {
    const { user } = await renderApp('/signin', { routes: server() });
    await fill(user, MAYA.email, 'not-this-one');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password');
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue(MAYA.email);
    expect(screen.getByTestId('location')).toHaveTextContent('/signin');
  });

  it('asks for the email and the password before sending anything', async () => {
    const { user, api } = await renderApp('/signin', { routes: server() });
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(api.sent('POST /api/auth/signin')).toHaveLength(0);
  });

  it('keeps the destination when the guest goes to create an account instead', async () => {
    const { user } = await renderApp('/checkout', { cart: CART, routes: server() });
    await user.click(await screen.findByRole('link', { name: 'Create an account' }));
    await user.type(screen.getByRole('textbox', { name: 'Full name' }), 'Ana Lima');
    await fill(user, 'ana@example.com', 'long-enough-1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Checkout' })).toBeInTheDocument();
  });
});

describe('creating an account', () => {
  it('refuses an empty name and a short password before sending', async () => {
    const { user, api } = await renderApp('/register', { routes: server() });
    await user.type(screen.getByRole('textbox', { name: 'Full name' }), '   ');
    await fill(user, 'ana@example.com', 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText('Use at least 10 characters')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Full name' })).toBeInvalid();
    expect(api.sent('POST /api/auth/register')).toHaveLength(0);
  });

  it('shows the server\'s error on the email field', async () => {
    const { user } = await renderApp('/register', { routes: server() });
    await user.type(screen.getByRole('textbox', { name: 'Full name' }), 'Maya Again');
    await fill(user, MAYA.email, 'long-enough-1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('An account with this email already exists')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAccessibleDescription('An account with this email already exists');
  });

  it('creates the account, signs in and opens the shop', async () => {
    const { user, api } = await renderApp('/register', { routes: server() });
    await user.type(screen.getByRole('textbox', { name: 'Full name' }), ' Ana Lima ');
    await fill(user, 'ana@example.com', 'long-enough-1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('link', { name: 'Your account, Ana' })).toBeInTheDocument();
    expect(api.sent('POST /api/auth/register')[0]!.body).toEqual({ name: 'Ana Lima', email: 'ana@example.com', password: 'long-enough-1' });
  });
});
