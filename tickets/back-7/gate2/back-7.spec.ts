import { expect, test } from '@playwright/test';
import { ACCOUNTS, signIn } from '../../../support/app.ts';

test.describe('Ticket back-7: signing out ends the session on the server', () => {
  test('a copy of the cookie made before signing out no longer signs in', async ({ request, playwright, baseURL }) => {
    await signIn(request, ACCOUNTS.maya);
    // The same cookie, held somewhere else: another tab, a shared computer, a copy.
    const copy = await playwright.request.newContext({ baseURL, storageState: await request.storageState() });
    expect((await copy.get('/api/me')).status(), 'the copy works while the session lives').toBe(200);

    expect((await request.post('/api/auth/signout')).status()).toBe(204);

    expect((await copy.get('/api/me')).status()).toBe(401);
    expect((await copy.get('/api/orders')).status()).toBe(401);
    await copy.dispose();
  });

  test('the browser that signed out is a guest again', async ({ request }) => {
    await signIn(request, ACCOUNTS.maya);
    await request.post('/api/auth/signout');
    expect((await request.get('/api/me')).status()).toBe(401);
  });

  test('signing out on one device leaves the other signed in', async ({ request, playwright, baseURL }) => {
    await signIn(request, ACCOUNTS.maya);
    const laptop = await playwright.request.newContext({ baseURL });
    await signIn(laptop, ACCOUNTS.maya);

    await request.post('/api/auth/signout');

    expect((await laptop.get('/api/me')).status()).toBe(200);
    await laptop.dispose();
  });

  test('signing out without a session is fine too', async ({ request }) => {
    expect((await request.post('/api/auth/signout')).status()).toBe(204);
  });

  test('after Sign out on the account page, a tab that was already open is signed out too', async ({ page, context }) => {
    await signIn(page.request, ACCOUNTS.maya);
    await page.goto('/account');
    const other = await context.newPage();
    await other.goto('/orders');
    await expect(other.getByRole('heading', { level: 1 })).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();

    // The other tab still shows what it had; what it asks the server next is refused.
    const answer = await other.evaluate(async () => (await fetch('/api/orders')).status);
    expect(answer).toBe(401);
  });
});
