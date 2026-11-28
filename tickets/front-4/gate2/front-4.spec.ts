import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ACCOUNTS, PASSWORD, fillCart, product } from '../../../support/app.ts';

/** Fills the sign-in form the visitor was sent to and submits it. */
async function signInOnScreen(page: Page, email: string = ACCOUNTS.maya): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.describe('Ticket front-4: after signing in, the visitor is where they were going', () => {
  test('a guest who clicked Checkout lands on the checkout, with the cart as it was', async ({ page, request }) => {
    const cup = await product(request, 'stoneware-cup-and-saucer');
    await fillCart(page, [{ product: cup, quantity: 2, color: 'Lagoon' }]);
    await page.goto('/cart');
    await page.getByRole('complementary', { name: 'Order summary' }).getByRole('link', { name: 'Checkout' }).click();
    await expect(page).toHaveURL(/\/signin(\?|$)/);
    await expect(page.getByText(/You will go straight back to checkout/)).toBeVisible();

    await signInOnScreen(page);

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Checkout' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Order summary' })).toContainText(cup.name);
  });

  test('a guest who opened the address of their orders lands on their orders', async ({ page }) => {
    await page.goto('/orders');
    await expect(page).toHaveURL(/\/signin(\?|$)/);
    await signInOnScreen(page);
    await expect(page).toHaveURL(/\/orders$/);
  });

  test('a guest who opened the link of one order lands on that order', async ({ page, request }) => {
    // The number of one of Maya's orders, read with a session of its own.
    await request.post('/api/auth/signin', { data: { email: ACCOUNTS.maya, password: PASSWORD } });
    const [order] = (await (await request.get('/api/orders')).json()) as { id: number; number: string }[];

    await page.goto(`/orders/${order!.id}`);
    await expect(page).toHaveURL(/\/signin(\?|$)/);
    await signInOnScreen(page);

    await expect(page).toHaveURL(new RegExp(`/orders/${order!.id}$`));
    await expect(page.getByRole('heading', { level: 1, name: `Order ${order!.number}` })).toBeVisible();
  });

  test('a visitor who came to sign in on their own lands on the shop', async ({ page }) => {
    await page.goto('/signin');
    await signInOnScreen(page);
    await expect(page.getByRole('link', { name: /^Your account,/ })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
});
