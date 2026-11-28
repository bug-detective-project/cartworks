import { Not } from 'typeorm';
import { describe, expect, it } from 'vitest';
import { Order } from '../entities/Order.ts';
import { useApi } from '../test/api.ts';
import { TODAY } from '../test/api.ts';
import { expectContract } from '../test/contract.ts';

const MAYA = 'maya.thompson@example.com';
const STAFF = 'nora@alderandfinch.example';

/** The contract (server/openapi.yaml) is what the screens and every other client are written against. */
describe('answers that must be the ones the contract describes', () => {
  const api = useApi();

  it('the summary of the day gives the sales in whole cents, as every amount of the API', async () => {
    const answer = await (await api.as(STAFF)).get<{ salesTodayCents: unknown }>('/api/admin/summary');
    expect(answer.status).toBe(200);
    expectContract('adminSummary', answer);

    const today = await api.dataSource().getRepository(Order).findBy({ placedOn: TODAY, status: Not('canceled') });
    expect(today.length).toBeGreaterThan(0);
    expect(answer.body.salesTodayCents).toBe(today.reduce((sum, order) => sum + order.totalCents, 0));
  });

  it('a wrong current password is refused with 422 on its field, and the password stays', async () => {
    const maya = await api.as(MAYA);
    const answer = await maya.put<{ fields?: Record<string, string> }>('/api/me/password', { currentPassword: 'not-this-one', newPassword: 'a-brand-new-password' });
    expect(answer.status).toBe(422);
    expectContract('changePassword', answer);
    expect(answer.body.fields).toEqual({ currentPassword: 'This is not your current password' });

    expect((await api.post('/api/auth/signin', { email: MAYA, password: 'cartworks-demo' })).status).toBe(200);
    expect((await api.post('/api/auth/signin', { email: MAYA, password: 'a-brand-new-password' })).status).toBe(401);
  });

  it('the right current password changes it, with 204 and no body', async () => {
    const maya = await api.as(MAYA);
    const answer = await maya.put('/api/me/password', { currentPassword: 'cartworks-demo', newPassword: 'a-brand-new-password' });
    expect(answer.status).toBe(204);
    expectContract('changePassword', answer);
    expect((await api.post('/api/auth/signin', { email: MAYA, password: 'a-brand-new-password' })).status).toBe(200);
  });
});
