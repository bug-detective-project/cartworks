import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.ts';
import { useApi } from './test/api.ts';

describe('the app', () => {
  const api = useApi();

  it('answers GET /api/today with the fixed day', async () => {
    const answer = await api.get('/api/today');
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({ today: '2026-11-27' });
  });

  it('refuses a host that is not local with 403', async () => {
    const response = await request(createApp()).get('/api/today').set('Host', 'shop.example.com');
    expect(response.status).toBe(403);
    expect(response.body).toEqual({ error: 'Forbidden host' });
  });

  it('answers an unknown /api path with 404 and an error body', async () => {
    const answer = await api.get('/api/nothing-here');
    expect(answer.status).toBe(404);
    expect(answer.body).toEqual({ error: 'Not found' });
  });
});
