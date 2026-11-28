# Solution: End the session where it lives

**Root cause.** The shop uses cookie sessions: the browser holds an id, and Redis holds the session that id points to (`server/src/session.ts`). `POST /api/auth/signout` only called `res.clearCookie(...)`, which asks **this browser** to forget its cookie. The session stayed in Redis until it expired by itself, so any copy of the cookie (another tab's request, a saved file, a shared computer's history) kept working.

## Step by step

1. **Reproduce it** with the `curl` commands of the ticket: the copied cookie still answers 200 after the sign-out.
2. **Look at Redis.** `redis-cli -u "$REDIS_URL" keys 'session:*'` lists one key after signing in. After signing out it is still there.
3. **Read the route** in `server/src/routes/auth.ts`:

   ```ts
   router.post('/auth/signout', (_req, res) => {
     res.clearCookie(SESSION_COOKIE);
     res.status(204).end();
   });
   ```

4. **Destroy the session on the server first**, with the helper `session.ts` already has:

   ```ts
   import { SESSION_COOKIE, endSession, startSession } from '../session.ts';

   router.post('/auth/signout', async (req, res) => {
     await endSession(req);
     res.clearCookie(SESSION_COOKIE);
     res.status(204).end();
   });
   ```

   `endSession` wraps `req.session.destroy(...)`, which removes the key from Redis. It is awaited: the answer goes out only after the session is really gone. Clearing the cookie stays, as a courtesy to the browser.
5. **Check the edges.** Without a session, `destroy` has nothing to remove and the route still answers 204. Another device has another session id and is not touched.

The reference also adds a regression test, `server/src/routes/signOutSession.test.ts`: a copy of the cookie made before signing out gets 401, nothing of the session is left in Redis, the same account on another device stays in, and the browser is told to forget the cookie.

Then run `npm test`, repeat the `curl` commands, and move the card to **In QA**.
