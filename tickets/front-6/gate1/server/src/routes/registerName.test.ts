import { describe, expect, it } from 'vitest';
import { User } from '../entities/User.ts';
import { useApi } from '../test/api.ts';

const ana = { name: 'Ana Lima', email: 'ana@example.com', password: 'long-enough-1' };

describe('the name of a new account', () => {
  const api = useApi();
  const users = () => api.dataSource().getRepository(User);

  it.each(['   ', '\t', ' \n '])('refuses a name of spaces only (%j), on the name field, and creates no account', async (name) => {
    const before = await users().count();
    const answer = await api.post<{ fields?: Record<string, string> }>('/api/auth/register', { ...ana, name });
    expect(answer.status).toBe(422);
    expect(answer.body.fields).toEqual({ name: 'Enter your name' });
    expect(await users().count()).toBe(before);
    expect(await users().findOneBy({ email: ana.email })).toBeNull();
    // No session either: the visitor is still a guest.
    expect((await api.get('/api/me')).status).toBe(401);
  });

  it('never stores an account without a name', async () => {
    await api.post('/api/auth/register', { ...ana, name: '  ' });
    await api.post('/api/auth/register', { ...ana, email: 'bia@example.com', name: ' Bia Souza ' });
    const stored = await users().find();
    expect(stored.every((user) => typeof user.name === 'string' && user.name.trim() !== '')).toBe(true);
    expect(stored.map((user) => user.name)).toContain('Bia Souza');
  });

  it('shows nobody as "Customer": every account the team lists has its own name', async () => {
    await api.post('/api/auth/register', { ...ana, name: '   ' });
    const owner = await api.as('daniel@alderandfinch.example');
    const people = (await owner.get<{ name: string; email: string }[]>('/api/admin/users')).body;
    expect(people.map((person) => person.name)).not.toContain('Customer');
    expect(people.map((person) => person.email)).not.toContain(ana.email);
  });

  it('keeps a real name without the spaces around it', async () => {
    const created = await api.post<{ name: string }>('/api/auth/register', { ...ana, name: '  Ana Lima ' });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe('Ana Lima');
    expect((await users().findOneByOrFail({ email: ana.email })).name).toBe('Ana Lima');
  });
});
