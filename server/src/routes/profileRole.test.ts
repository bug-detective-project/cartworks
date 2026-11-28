import { describe, expect, it } from 'vitest';
import { User } from '../entities/User.ts';
import { useApi } from '../test/api.ts';

const MAYA = 'maya.thompson@example.com';
const OWNER = 'daniel@alderandfinch.example';

describe('what a customer may change in their own profile', () => {
  const api = useApi();
  const users = () => api.dataSource().getRepository(User);

  it('does not take a role from the request: the customer stays a customer', async () => {
    const maya = await api.as(MAYA);
    for (const role of ['owner', 'staff', 'admin']) {
      const answer = await maya.patch<{ role: string }>('/api/me', { name: 'Maya Thompson', role });
      expect(answer.body.role, role).toBe('customer');
    }
    expect((await users().findOneByOrFail({ email: MAYA })).role).toBe('customer');
  });

  it('keeps the store admin closed to a customer who sent a role', async () => {
    const maya = await api.as(MAYA);
    await maya.patch('/api/me', { role: 'owner' });
    for (const url of ['/api/admin/summary', '/api/admin/orders', '/api/admin/users']) {
      expect((await maya.get(url)).status, url).toBe(403);
    }
  });

  it('does not take an id or a password hash from the request either', async () => {
    const maya = await api.as(MAYA);
    const before = await users().findOneByOrFail({ email: MAYA });
    const owner = await users().findOneByOrFail({ email: OWNER });
    await maya.patch('/api/me', { phone: '(828) 555-0199', id: owner.id, passwordHash: 'x', joinedOn: '2020-01-01' });

    const after = await users().findOneByOrFail({ email: MAYA });
    expect(after).toMatchObject({ id: before.id, passwordHash: before.passwordHash, joinedOn: before.joinedOn, phone: '(828) 555-0199' });
    // The owner's account is still the owner's.
    expect(await users().findOneByOrFail({ id: owner.id })).toMatchObject({ email: OWNER, role: 'owner' });
    expect((await api.post('/api/auth/signin', { email: MAYA, password: 'cartworks-demo' })).status).toBe(200);
  });

  it('still changes the name, the email and the phone', async () => {
    const maya = await api.as(MAYA);
    const answer = await maya.patch('/api/me', { name: '  Maya T. Reed ', email: 'Maya.Reed@Example.com', phone: null });
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ name: 'Maya T. Reed', email: 'maya.reed@example.com', phone: null, role: 'customer' });
  });
});
