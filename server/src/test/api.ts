import type { Express } from 'express';
import request from 'supertest';
import { beforeEach } from 'vitest';
import { createApp } from '../app.ts';

export interface Answer<Body> {
  status: number;
  body: Body;
}

export interface TestApi {
  /** What the server logged about errors nobody planned for. */
  log: string[];
  get<Body = unknown>(url: string): Promise<Answer<Body>>;
  post<Body = unknown>(url: string, payload?: object): Promise<Answer<Body>>;
}

/** The day every server test runs on: the Friday of the mocks. */
export const TODAY = '2026-11-27';

/** The API as the local client reaches it, on a fixed day. */
export function useApi(): TestApi {
  let app: Express;
  const log: string[] = [];

  beforeEach(() => {
    process.env.CARTWORKS_TODAY = TODAY;
    app = createApp({ log: (line) => log.push(line) });
    log.length = 0;
  });

  const answer = <Body>(response: request.Response): Answer<Body> => ({ status: response.status, body: response.body as Body });

  return {
    log,
    get: async (url) => answer(await request(app).get(url).set('Host', 'localhost:3001')),
    post: async (url, payload) => answer(await request(app).post(url).set('Host', 'localhost:3001').send(payload ?? {})),
  };
}
