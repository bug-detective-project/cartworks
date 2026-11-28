import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, PASSWORD, TODAY, signIn } from '../../../support/app.ts';
import { contractProblems } from '../../../support/contract.ts';

interface Order {
  placedOn: string;
  status: string;
  totalCents: number;
}

/** What the shop sold today, added up from the orders themselves. */
async function soldToday(request: APIRequestContext): Promise<number> {
  const orders = (await (await request.get('/api/admin/orders')).json()) as Order[];
  const today = orders.filter((order) => order.placedOn === TODAY && order.status !== 'canceled');
  expect(today.length).toBeGreaterThan(0);
  return today.reduce((sum, order) => sum + order.totalCents, 0);
}

const dollars = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

test.describe('Ticket back-11: the answers are the ones the contract describes', () => {
  test('the numbers of the day follow the contract, with the sales in whole cents', async ({ request }) => {
    await signIn(request, ACCOUNTS.staff);
    const answer = await request.get('/api/admin/summary');
    expect(answer.status()).toBe(200);
    const body = (await answer.json()) as { salesTodayCents: unknown };
    expect(contractProblems('adminSummary', 200, body)).toEqual([]);
    expect(body.salesTodayCents).toBe(await soldToday(request));
  });

  test('the store admin shows the sales of today as the orders add up', async ({ page }) => {
    await signIn(page.request, ACCOUNTS.staff);
    const expected = dollars(await soldToday(page.request));
    await page.goto('/admin');
    const tile = page.getByRole('list', { name: 'Today' }).getByRole('listitem').filter({ hasText: 'Sales today' });
    await expect(tile).toContainText(expected);
  });

  test('a wrong current password is refused with 422 on its field, and the password stays', async ({ request, playwright, baseURL }) => {
    await signIn(request, ACCOUNTS.jordan);
    const answer = await request.put('/api/me/password', { data: { currentPassword: 'not-this-one', newPassword: 'a-brand-new-password' } });
    expect(answer.status()).toBe(422);
    const body = (await answer.json()) as { fields?: Record<string, string> };
    expect(contractProblems('changePassword', 422, body)).toEqual([]);
    expect(Object.keys(body.fields ?? {})).toEqual(['currentPassword']);

    const other = await playwright.request.newContext({ baseURL });
    expect((await other.post('/api/auth/signin', { data: { email: ACCOUNTS.jordan, password: 'a-brand-new-password' } })).status()).toBe(401);
    expect((await other.post('/api/auth/signin', { data: { email: ACCOUNTS.jordan, password: PASSWORD } })).status()).toBe(200);
    await other.dispose();
  });

  test('the account page says the current password is wrong, and does not say it was changed', async ({ page }) => {
    await signIn(page.request, ACCOUNTS.jordan);
    await page.goto('/account');
    const form = page.getByRole('form', { name: 'Password' });
    await form.getByLabel('Current password').fill('not-this-one');
    await form.getByLabel('New password').fill('a-brand-new-password');
    await form.getByRole('button', { name: 'Change password' }).click();
    await expect(form.getByLabel('Current password')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Your password was changed.')).toBeHidden();
  });

  test('the right current password changes it, with 204 and no body', async ({ request, playwright, baseURL }) => {
    // An account of its own: the sample accounts keep their password for the other tests.
    const email = 'new.password@example.com';
    expect((await request.post('/api/auth/register', { data: { name: 'Rosa Prado', email, password: PASSWORD } })).status()).toBe(201);
    const answer = await request.put('/api/me/password', { data: { currentPassword: PASSWORD, newPassword: 'a-brand-new-password' } });
    expect(answer.status()).toBe(204);
    expect(await answer.text()).toBe('');

    const other = await playwright.request.newContext({ baseURL });
    expect((await other.post('/api/auth/signin', { data: { email, password: PASSWORD } })).status()).toBe(401);
    expect((await other.post('/api/auth/signin', { data: { email, password: 'a-brand-new-password' } })).status()).toBe(200);
    await other.dispose();
  });
});
