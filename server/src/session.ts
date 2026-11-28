import { RedisStore } from 'connect-redis';
import type { Request, RequestHandler } from 'express';
import session from 'express-session';
import type { Cache } from './cache.ts';

declare module 'express-session' {
  interface SessionData {
    /** Who is signed in. Nothing else about the account is kept in the session. */
    userId?: number;
  }
}

export const SESSION_COOKIE = 'cartworks.sid';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Sessions by cookie. The browser holds only an id, signed and out of the reach of scripts; what
 * the id means is in Redis, so signing out really ends it and every instance of the server knows it.
 */
export function sessionMiddleware(cache: Cache, secret: string): RequestHandler {
  return session({
    name: SESSION_COOKIE,
    secret,
    store: new RedisStore({ client: cache, prefix: 'session:' }),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: WEEK_MS },
  });
}

/** Starts a session for a user under a new id: whatever id the browser had before is worth nothing. */
export function startSession(req: Request, userId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error as Error);
        return;
      }
      req.session.userId = userId;
      req.session.save((saveError) => (saveError ? reject(saveError as Error) : resolve()));
    });
  });
}

/** Ends the session on the server: its id stops meaning anything, whoever holds the cookie. */
export function endSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error as Error) : resolve()));
  });
}
