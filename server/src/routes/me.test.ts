import { describe, expect, it } from 'vitest';
import { User } from '../entities/User.ts';
import { useApi } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

const MAYA = 'maya.thompson@example.com';
const studio = { label: 'Studio', street: '12 Wall St', city: 'Asheville', state: 'NC', zip: '28801' };

describe('the profile', () => {
  const api = useApi();

  it('updates the name and the phone', async () => {
    const maya = await api.as(MAYA);
    const answer = await maya.patch('/api/me', { name: ' Maya T. Thompson ', phone: '(828) 555-0199' });
    expectContract('updateMe', answer);
    expect(answer.body).toMatchObject({ name: 'Maya T. Thompson', phone: '(828) 555-0199', email: MAYA });
    expect((await maya.get('/api/me')).body).toEqual(answer.body);
  });

  it('ignores role in the body: the user stays a customer', async () => {
    const maya = await api.as(MAYA);
    const answer = await maya.patch('/api/me', { name: 'Maya Thompson', role: 'owner', id: 1, passwordHash: 'x' });
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ role: 'customer' });
    const stored = await api.dataSource().getRepository(User).findOneByOrFail({ email: MAYA });
    expect(stored.role).toBe('customer');
    expect(stored.passwordHash).toMatch(/^scrypt\$/);
    expect((await maya.get('/api/admin/summary')).status).not.toBe(200);
  });

  it('refuses a name of spaces only, and an email another account has', async () => {
    const maya = await api.as(MAYA);
    const blank = await maya.patch('/api/me', { name: '  ' });
    expect(blank.status).toBe(422);
    expect(blank.body).toMatchObject({ fields: { name: 'Enter your name' } });
    const taken = await maya.patch('/api/me', { email: 'jordan.blake@example.com' });
    expectContract('updateMe', taken);
    expect(taken.status).toBe(409);
    expect(taken.body).toMatchObject({ fields: { email: 'An account with this email already exists' } });
  });

  it('changes the password only with the current one', async () => {
    const maya = await api.as(MAYA);
    const wrong = await maya.put('/api/me/password', { currentPassword: 'not-this-one', newPassword: 'a-brand-new-password' });
    expectContract('changePassword', wrong);
    expect(wrong.status).toBe(422);
    expect(wrong.body).toMatchObject({ fields: { currentPassword: 'This is not your current password' } });

    const changed = await maya.put('/api/me/password', { currentPassword: 'cartworks-demo', newPassword: 'a-brand-new-password' });
    expectContract('changePassword', changed);
    expect(changed.status).toBe(204);
    expect((await api.post('/api/auth/signin', { email: MAYA, password: 'cartworks-demo' })).status).toBe(401);
    expect((await api.post('/api/auth/signin', { email: MAYA, password: 'a-brand-new-password' })).status).toBe(200);
  });

  it('asks to sign in without a session', async () => {
    for (const answer of [await api.patch('/api/me', { name: 'X' }), await api.get('/api/me/addresses'), await api.post('/api/me/addresses', studio)]) {
      expect(answer.status).toBe(401);
      expect(answer.body).toEqual({ error: 'Sign in to continue' });
    }
  });
});

describe('the saved addresses', () => {
  const api = useApi();

  it('lists, creates, updates and deletes the user\'s own addresses', async () => {
    const maya = await api.as(MAYA);
    const list = await maya.get<{ id: number; label: string }[]>('/api/me/addresses');
    expectContract('listAddresses', list);
    expect(list.body.map((address) => address.label)).toEqual(['Home', 'Work']);

    const created = await maya.post<{ id: number }>('/api/me/addresses', studio);
    expectContract('createAddress', created);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ ...studio, unit: null, isDefault: false });

    const updated = await maya.put(`/api/me/addresses/${created.body.id}`, { ...studio, unit: 'Floor 2', isDefault: true });
    expectContract('updateAddress', updated);
    expect(updated.body).toMatchObject({ unit: 'Floor 2', isDefault: true });
    const after = await maya.get<{ label: string; isDefault: boolean }[]>('/api/me/addresses');
    expect(after.body.filter((address) => address.isDefault).map((address) => address.label)).toEqual(['Studio']);

    const removed = await maya.delete(`/api/me/addresses/${created.body.id}`);
    expectContract('deleteAddress', removed);
    expect(removed.status).toBe(204);
    expect((await maya.get<unknown[]>('/api/me/addresses')).body).toHaveLength(2);
  });

  it('answers 404 for another user\'s address, and changes nothing', async () => {
    const maya = await api.as(MAYA);
    const jordan = await api.as('jordan.blake@example.com');
    const [home] = (await maya.get<{ id: number }[]>('/api/me/addresses')).body;

    const updated = await jordan.put(`/api/me/addresses/${home!.id}`, studio);
    expectContract('updateAddress', updated);
    expect(updated.status).toBe(404);
    const removed = await jordan.delete(`/api/me/addresses/${home!.id}`);
    expectContract('deleteAddress', removed);
    expect(removed.status).toBe(404);
    expect((await maya.get<{ street: string }[]>('/api/me/addresses')).body[0]).toMatchObject({ street: '214 Haywood Rd' });
  });

  it('refuses a state that is not two capital letters, on its field', async () => {
    const maya = await api.as(MAYA);
    const answer = await maya.post<{ fields: Record<string, string> }>('/api/me/addresses', { ...studio, state: 'North Carolina' });
    expect(answer.status).toBe(422);
    expect(Object.keys(answer.body.fields)).toEqual(['state']);
  });
});
