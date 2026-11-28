import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, PASSWORD, signIn } from '../../../support/app.ts';

interface Account {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  role: string;
}
const me = async (request: APIRequestContext) => (await (await request.get('/api/me')).json()) as Account;

test.describe('Ticket back-4: a customer changes their profile, and nothing else of their account', () => {
  test('a role sent with the profile is not taken: the customer stays a customer', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    for (const role of ['owner', 'staff', 'admin']) {
      const answer = await request.patch('/api/me', { data: { name: 'Jordan Blake', role } });
      expect(((await answer.json()) as Account).role, `after sending role ${role}`).toBe('customer');
    }
    expect((await me(request)).role).toBe('customer');
  });

  test('the store admin stays closed to a customer who sent a role', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    await request.patch('/api/me', { data: { role: 'owner' } });
    for (const url of ['/api/admin/summary', '/api/admin/orders', '/api/admin/products', '/api/admin/coupons', '/api/admin/users']) {
      expect((await request.get(url)).status(), url).toBe(403);
    }
  });

  test('an id sent with the profile does not move the changes to another account', async ({ request, playwright, baseURL }) => {
    const owner = await playwright.request.newContext({ baseURL });
    await signIn(owner, ACCOUNTS.owner);
    const before = await me(owner);

    await signIn(request, ACCOUNTS.jordan);
    const mine = await me(request);
    await request.patch('/api/me', { data: { phone: '(828) 555-0199', id: before.id } });

    expect(await me(request)).toMatchObject({ id: mine.id, email: ACCOUNTS.jordan, phone: '(828) 555-0199' });
    expect(await me(owner)).toEqual(before);
    await owner.dispose();
  });

  test('a password hash sent with the profile does not change the password', async ({ request, playwright, baseURL }) => {
    await signIn(request, ACCOUNTS.jordan);
    await request.patch('/api/me', { data: { name: 'Jordan Blake', passwordHash: 'not-a-hash', password: 'another-password-1' } });

    const again = await playwright.request.newContext({ baseURL });
    expect((await again.post('/api/auth/signin', { data: { email: ACCOUNTS.jordan, password: PASSWORD } })).status()).toBe(200);
    await again.dispose();
  });

  test('the name, the email and the phone still change', async ({ request }) => {
    await signIn(request, ACCOUNTS.jordan);
    const answer = await request.patch('/api/me', { data: { name: '  Jordan B. Blake ', phone: '(828) 555-0100' } });
    expect(answer.status()).toBe(200);
    expect(await me(request)).toMatchObject({ name: 'Jordan B. Blake', phone: '(828) 555-0100', role: 'customer' });
  });
});
