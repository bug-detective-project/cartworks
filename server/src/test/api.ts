import type { Express } from 'express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { afterAll, beforeEach } from 'vitest';
import { createApp } from '../app.ts';
import { createCache } from '../cache.ts';
import type { Cache } from '../cache.ts';
import { redisUrl } from '../config.ts';
import { resetDatabase } from '../db.ts';
import { DEMO_PASSWORD } from '../seed.ts';
import { testDataSource } from './database.ts';

export interface Answer<Body> {
  status: number;
  body: Body;
  headers: Record<string, string | string[] | undefined>;
}

/** The requests of one visitor: an anonymous one, or one with a session. */
export interface Visitor {
  get<Body = unknown>(url: string): Promise<Answer<Body>>;
  post<Body = unknown>(url: string, payload?: object): Promise<Answer<Body>>;
  put<Body = unknown>(url: string, payload?: object): Promise<Answer<Body>>;
  patch<Body = unknown>(url: string, payload?: object): Promise<Answer<Body>>;
  delete<Body = unknown>(url: string): Promise<Answer<Body>>;
  /** The session cookie this visitor holds ("cartworks.sid=…"), or undefined without a session. */
  cookie(): string | undefined;
}

export interface TestApi extends Visitor {
  /** What the server logged about errors nobody planned for. */
  log: string[];
  dataSource(): DataSource;
  cache(): Cache;
  /** A visitor signed in to one of the sample accounts ("maya.thompson@example.com"). */
  as(email: string): Promise<Visitor>;
  /** A visitor that sends this cookie and keeps nothing else; `app` may be another instance of the server. */
  withCookie(cookie: string, app?: Express): Visitor;
  /** Another instance of the server over the same database and the same Redis. */
  anotherApp(): Express;
}

/** The day every server test runs on: the Friday of the mocks. */
export const TODAY = '2026-11-27';
/** The second database of the Redis: the tests never touch the sessions and the cache of database 0. */
const TEST_REDIS_DATABASE = 1;
const HOST = 'localhost:3001';

/**
 * The API over the test database and the test Redis, with the sample shop back before every test
 * of the file, on a fixed day.
 */
export function useApi(): TestApi {
  let dataSource: DataSource | undefined;
  let cache: Cache | undefined;
  let app: Express;
  let anonymous: Visitor;
  const log: string[] = [];
  const build = () => createApp({ dataSource: dataSource!, cache: cache!, log: (line) => log.push(line) });

  beforeEach(async () => {
    process.env.CARTWORKS_TODAY = TODAY;
    dataSource ??= await testDataSource();
    cache ??= await createCache(redisUrl(), TEST_REDIS_DATABASE);
    await resetDatabase(dataSource, TODAY, cache);
    app = build();
    anonymous = visitor(request.agent(app));
    log.length = 0;
  });

  afterAll(async () => {
    await dataSource?.destroy();
    await cache?.close();
  });

  const answer = <Body>(response: request.Response): Answer<Body> => ({ status: response.status, body: response.body as Body, headers: response.headers });

  /** A visitor over an agent, which keeps cookies between requests, or over a fixed cookie. */
  function visitor(agent: ReturnType<typeof request.agent>, fixedCookie?: string): Visitor {
    let cookie = fixedCookie;
    const send = async <Body>(test: request.Test, payload?: object): Promise<Answer<Body>> => {
      test.set('Host', HOST);
      if (fixedCookie) {
        test.set('Cookie', fixedCookie);
      }
      const response = await (payload === undefined ? test : test.send(payload));
      const set = ([] as string[]).concat(response.headers['set-cookie'] ?? []).find((value) => value.startsWith('cartworks.sid='));
      if (set && !fixedCookie) {
        cookie = set.split(';')[0];
      }
      return answer<Body>(response);
    };
    return {
      get: (url) => send(agent.get(url)),
      post: (url, payload) => send(agent.post(url), payload ?? {}),
      put: (url, payload) => send(agent.put(url), payload ?? {}),
      patch: (url, payload) => send(agent.patch(url), payload ?? {}),
      delete: (url) => send(agent.delete(url)),
      cookie: () => cookie,
    };
  }

  return {
    log,
    dataSource: () => dataSource!,
    cache: () => cache!,
    get: (url) => anonymous.get(url),
    post: (url, payload) => anonymous.post(url, payload),
    put: (url, payload) => anonymous.put(url, payload),
    patch: (url, payload) => anonymous.patch(url, payload),
    delete: (url) => anonymous.delete(url),
    cookie: () => anonymous.cookie(),
    async as(email) {
      const signedIn = visitor(request.agent(app));
      const response = await signedIn.post('/api/auth/signin', { email, password: DEMO_PASSWORD });
      if (response.status !== 200) {
        throw new Error(`Could not sign in as ${email}: ${response.status} ${JSON.stringify(response.body)}`);
      }
      return signedIn;
    },
    withCookie: (cookie, other) => visitor(request.agent(other ?? app), cookie),
    anotherApp: build,
  };
}
