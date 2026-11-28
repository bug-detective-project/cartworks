import { act, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { added } from '../store/cartSlice.ts';
import { CART, DANIEL, MAYA, PRIYA } from '../test/mockApi.ts';
import { renderApp } from '../test/renderApp.tsx';

describe('the header', () => {
  it('shows the shop name and the departments from the API', async () => {
    await renderApp('/');
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('link', { name: 'Alder & Finch' })).toHaveAttribute('href', '/');
    const departments = await within(banner).findByRole('navigation', { name: 'Departments' });
    expect(within(departments).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Shop all', '/'],
      ['Cookware', '/?category=cookware'],
      ['Tableware', '/?category=tableware'],
      ['Coffee & Tea', '/?category=coffee-and-tea'],
      ['Home', '/?category=home'],
    ]);
  });

  it('shows the cart count', async () => {
    await renderApp('/', { cart: CART });
    expect(screen.getByRole('button', { name: 'Cart, 4 items' })).toHaveTextContent('4');
  });

  it('says 1 item, and 0 items for an empty cart', async () => {
    const { store } = await renderApp('/');
    expect(screen.getByRole('button', { name: 'Cart, 0 items' })).toBeInTheDocument();
    act(() => void store.dispatch(added(CART[0]!)));
    expect(screen.getByRole('button', { name: 'Cart, 1 item' })).toBeInTheDocument();
  });

  it('the count follows the cart', async () => {
    const { store } = await renderApp('/', { cart: CART });
    act(() => void store.dispatch(added({ ...CART[1]!, quantity: 3 })));
    expect(screen.getByRole('button', { name: 'Cart, 7 items' })).toBeInTheDocument();
  });

  it('shows Sign in to a guest and the first name to a customer', async () => {
    const guest = await renderApp('/');
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/signin');
    guest.unmount();
    await renderApp('/', { user: MAYA });
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('link', { name: 'Your account, Maya' })).toHaveAttribute('href', '/orders');
    expect(within(banner).queryByRole('link', { name: 'Sign in' })).toBeNull();
    expect(within(banner).queryByRole('link', { name: 'Store admin' })).toBeNull();
  });

  it.each([PRIYA, DANIEL])('shows Store admin to the team: $role', async (member) => {
    await renderApp('/', { user: member });
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Store admin' })).toHaveAttribute('href', '/admin');
  });

  it('opens and closes the menu with the keyboard', async () => {
    const { user } = await renderApp('/', { user: MAYA });
    const button = screen.getByRole('button', { name: 'Menu' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: 'Menu' })).toBeNull();

    button.focus();
    await user.keyboard('{Enter}');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('navigation', { name: 'Menu' });
    expect(within(menu).getByRole('link', { name: 'Cookware' })).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'My orders' })).toHaveAttribute('href', '/orders');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('navigation', { name: 'Menu' })).toBeNull();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('closes the menu on a click outside it', async () => {
    const { user } = await renderApp('/');
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    // A click inside the menu, on something that is not a link, keeps it open.
    await user.click(screen.getByRole('navigation', { name: 'Menu' }));
    expect(screen.getByRole('navigation', { name: 'Menu' })).toBeInTheDocument();
    await user.click(screen.getByRole('main'));
    expect(screen.queryByRole('navigation', { name: 'Menu' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes the menu when a link of it is followed', async () => {
    const { user } = await renderApp('/');
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(within(screen.getByRole('navigation', { name: 'Menu' })).getByRole('link', { name: 'Tableware' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/?category=tableware');
    expect(screen.queryByRole('navigation', { name: 'Menu' })).toBeNull();
  });

  it('searches from the header', async () => {
    const { user } = await renderApp('/cart');
    await user.type(within(screen.getByRole('banner')).getByRole('searchbox', { name: 'Search products' }), 'teapot{Enter}');
    expect(screen.getByTestId('location')).toHaveTextContent('/?q=teapot');
  });
});
