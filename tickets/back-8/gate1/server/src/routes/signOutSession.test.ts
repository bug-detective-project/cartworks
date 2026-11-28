import { describe, expect, it } from 'vitest';
import { useApi } from '../test/api.ts';

const MAYA = 'maya.thompson@example.com';

describe('signing out', () => {
  const api = useApi();

  it('ends the session on the server: a copy of the cookie made before signing out gets 401', async () => {
    const maya = await api.as(MAYA);
    const cookie = maya.cookie()!;
    expect((await api.withCookie(cookie).get('/api/me')).status).toBe(200);

    expect((await maya.post('/api/auth/signout')).status).toBe(204);
    // Whoever holds the old cookie (another device, a copy from a shared computer) holds nothing.
    expect((await api.withCookie(cookie).get('/api/me')).status).toBe(401);
    expect((await api.withCookie(cookie).get('/api/orders')).status).toBe(401);
  });

  it('leaves nothing of the session in Redis', async () => {
    const maya = await api.as(MAYA);
    expect(await api.cache().keys('session:*')).toHaveLength(1);
    await maya.post('/api/auth/signout');
    expect(await api.cache().keys('session:*')).toEqual([]);
  });

  it('ends only the session that signed out: the same account on another device stays in', async () => {
    const [phone, laptop] = [await api.as(MAYA), await api.as(MAYA)];
    await phone.post('/api/auth/signout');
    expect((await laptop.get('/api/me')).status).toBe(200);
  });

  it('tells the browser to forget the cookie', async () => {
    const maya = await api.as(MAYA);
    const out = await maya.post('/api/auth/signout');
    expect(String(out.headers['set-cookie'])).toMatch(/cartworks\.sid=;/);
    expect((await maya.get('/api/me')).status).toBe(401);
  });
});
