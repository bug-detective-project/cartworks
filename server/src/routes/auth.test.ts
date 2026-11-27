import { describe, expect, it } from 'vitest';
import { User } from '../entities/User.ts';
import { useApi } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

const ana = { name: 'Ana Lima', email: 'ana@example.com', password: 'long-enough-1' };

describe('accounts and sessions', () => {
  const api = useApi();
  const users = () => api.dataSource().getRepository(User);

  it('registers, signs in at once and answers GET /api/me', async () => {
    const created = await api.post<{ id: number; role: string }>('/api/auth/register', ana);
    expectContract('register', created);
    expect(created.body).toMatchObject({ name: 'Ana Lima', email: 'ana@example.com', role: 'customer', phone: null, joinedOn: '2026-11-27' });
    expect(created.body).not.toHaveProperty('passwordHash');

    const me = await api.get('/api/me');
    expectContract('getMe', me);
    expect(me.body).toEqual(created.body);
  });

  it('never keeps the password, only its hash', async () => {
    await api.post('/api/auth/register', ana);
    const stored = await users().findOneByOrFail({ email: 'ana@example.com' });
    expect(stored.passwordHash).toMatch(/^scrypt\$/);
    expect(stored.passwordHash).not.toContain(ana.password);
  });

  it('keeps the name without the spaces around it, and the email in lower case', async () => {
    const created = await api.post('/api/auth/register', { ...ana, name: '  Ana Lima ', email: 'Ana@Example.com' });
    expect(created.body).toMatchObject({ name: 'Ana Lima', email: 'ana@example.com' });
  });

  it('refuses a name of spaces only with 422 on name, and stores nothing', async () => {
    const answer = await api.post('/api/auth/register', { ...ana, name: '   ' });
    expectContract('register', answer);
    expect(answer.status).toBe(422);
    expect(answer.body).toEqual({ error: 'Check the highlighted fields', fields: { name: 'Enter your name' } });
    expect(await users().findOneBy({ email: 'ana@example.com' })).toBeNull();
  });

  it('refuses a second account with the same email with 409, whatever its case', async () => {
    const answer = await api.post('/api/auth/register', { ...ana, email: 'Maya.Thompson@example.com' });
    expectContract('register', answer);
    expect(answer.status).toBe(409);
    expect(answer.body).toEqual({ error: 'Check the highlighted fields', fields: { email: 'An account with this email already exists' } });
  });

  it('signs in to a sample account', async () => {
    const answer = await api.post('/api/auth/signin', { email: 'maya.thompson@example.com', password: 'cartworks-demo' });
    expectContract('signIn', answer);
    expect(answer.body).toMatchObject({ name: 'Maya Thompson', role: 'customer', phone: '(828) 555-0142' });
    expect((await api.get('/api/me')).status).toBe(200);
  });

  it('refuses a wrong password with 401, in the same words as an unknown email', async () => {
    const wrong = await api.post('/api/auth/signin', { email: 'maya.thompson@example.com', password: 'not-this-one' });
    const unknown = await api.post('/api/auth/signin', { email: 'nobody@example.com', password: 'cartworks-demo' });
    expectContract('signIn', wrong);
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual({ error: 'Wrong email or password' });
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
    expect((await api.get('/api/me')).status).toBe(401);
  });

  it('asks to sign in on GET /api/me without a session', async () => {
    const answer = await api.get('/api/me');
    expectContract('getMe', answer);
    expect(answer.body).toEqual({ error: 'Sign in to continue' });
  });

  it('gives the cookie only to scripts of the server: HttpOnly, SameSite=Lax', async () => {
    const answer = await api.post('/api/auth/signin', { email: 'maya.thompson@example.com', password: 'cartworks-demo' });
    const cookie = ([] as string[]).concat(answer.headers['set-cookie'] ?? []).find((value) => value.startsWith('cartworks.sid='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('gives a new session on sign-in: the cookie from before signing in is not the session', async () => {
    const maya = await api.as('maya.thompson@example.com');
    const first = maya.cookie()!;
    await maya.post('/api/auth/signin', { email: 'maya.thompson@example.com', password: 'cartworks-demo' });
    expect(maya.cookie()).not.toBe(first);
    expect((await api.withCookie(first).get('/api/me')).status).toBe(401);
  });

  it('signing out ends the session on the server: the old cookie gets 401', async () => {
    const maya = await api.as('maya.thompson@example.com');
    const cookie = maya.cookie()!;
    expect((await api.withCookie(cookie).get('/api/me')).status).toBe(200);

    const out = await maya.post('/api/auth/signout');
    expectContract('signOut', out);
    expect(out.status).toBe(204);
    expect((await maya.get('/api/me')).status).toBe(401);
    // Whoever copied the cookie before the sign-out holds nothing.
    expect((await api.withCookie(cookie).get('/api/me')).status).toBe(401);
  });

  it('signing out without a session is fine too', async () => {
    expect((await api.post('/api/auth/signout')).status).toBe(204);
  });

  it('keeps the session in Redis, not in the process: another instance of the server knows it', async () => {
    const maya = await api.as('maya.thompson@example.com');
    const answer = await api.withCookie(maya.cookie()!, api.anotherApp()).get('/api/me');
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ email: 'maya.thompson@example.com' });
    expect(await api.cache().keys('session:*')).toHaveLength(1);
  });
});
