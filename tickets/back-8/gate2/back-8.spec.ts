import { expect, test } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { ACCOUNTS, PASSWORD, signIn } from '../../../support/app.ts';

interface Person {
  name: string;
  email: string;
}

/** Everybody with an account, as the owner sees them under Admin, People. */
async function people(request: APIRequestContext): Promise<Person[]> {
  await signIn(request, ACCOUNTS.owner);
  const answer = await request.get('/api/admin/users');
  expect(answer.status()).toBe(200);
  return (await answer.json()) as Person[];
}

test.describe('Ticket back-8: an account always has a name', () => {
  for (const [what, name] of [
    ['spaces', '   '],
    ['a tab', '\t'],
    ['spaces and a line break', ' \n '],
  ] as const) {
    test(`a name of ${what} only is refused on the name field, and no account is created`, async ({ request, playwright, baseURL }) => {
      const email = `nameless-${what.replaceAll(' ', '-')}@example.com`;
      const answer = await request.post('/api/auth/register', { data: { name, email, password: PASSWORD } });
      expect(answer.status()).toBe(422);
      const body = (await answer.json()) as { fields?: Record<string, string> };
      expect(Object.keys(body.fields ?? {})).toEqual(['name']);
      expect(body.fields?.name?.trim()).not.toBe('');

      // The visitor is still a guest, and nobody can sign in with that email.
      expect((await request.get('/api/me')).status()).toBe(401);
      expect((await request.post('/api/auth/signin', { data: { email, password: PASSWORD } })).status()).toBe(401);

      const owner = await playwright.request.newContext({ baseURL });
      expect((await people(owner)).map((person) => person.email)).not.toContain(email);
      await owner.dispose();
    });
  }

  test('the shop lists nobody as "Customer": every account has the name its owner gave', async ({ request, playwright, baseURL }) => {
    await request.post('/api/auth/register', { data: { name: '  ', email: 'nobody@example.com', password: PASSWORD } });
    const owner = await playwright.request.newContext({ baseURL });
    const everybody = await people(owner);
    expect(everybody.length).toBeGreaterThan(3);
    for (const person of everybody) {
      expect(typeof person.name, person.email).toBe('string');
      expect(person.name.trim(), person.email).not.toBe('');
      expect(person.name, person.email).not.toBe('Customer');
    }
    await owner.dispose();
  });

  test('a real name is kept, without the spaces typed around it', async ({ request }) => {
    const answer = await request.post('/api/auth/register', { data: { name: '  Ana Lima ', email: 'ana.lima@example.com', password: PASSWORD } });
    expect(answer.status()).toBe(201);
    expect(((await answer.json()) as Person).name).toBe('Ana Lima');
    // Registering signs the new customer in.
    const me = await request.get('/api/me');
    expect(me.status()).toBe(200);
    expect(((await me.json()) as Person).name).toBe('Ana Lima');
  });

  test('creating an account on the page still works', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Full name').fill('Bia Souza');
    await page.getByLabel('Email').fill('bia.souza@example.com');
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Create an account' })).toBeHidden();
    const me = await page.request.get('/api/me');
    expect(me.status()).toBe(200);
    expect(((await me.json()) as Person).name).toBe('Bia Souza');
  });
});
