# CW-207: After signing out, the old session still works

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | Highest |
| Reporter | Leo Marchetti (Customer support) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (sessions) |
| Labels | `api`, `sessions`, `sign-out`, `security` |
| Sprint | CW Sprint 1 |
| Created | Nov 27, 2026 11:10 |

## Description

A customer uses the shop from a computer at her public library. She told us she always clicks **Sign out** before leaving, and that last week somebody placed an order from her account after she had left. We canceled it.

I asked the partner who is building our mobile app to look, since he knows these things. His words: "Your sign-out only makes the browser forget the cookie. The session itself is still alive on your server. Anyone who kept a copy of that cookie is still signed in, for as long as the session lasts." He proved it in two minutes: he copied the cookie from his browser, clicked Sign out, and then listed his orders from a terminal with the copied cookie.

A sign-out that leaves the session open is not a sign-out.

## Steps to reproduce

In the VS Code terminal, with the app running:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
cp jar copy
curl -b jar -c jar -X POST http://localhost:3001/api/auth/signout
curl -b copy http://localhost:3001/api/me
```

`copy` is the cookie as it was before signing out.

You can also see the sessions the server holds: `redis-cli -u "$REDIS_URL" keys 'session:*'`.

## Expected result

- The last request answers **401** "Sign in to continue": the session is over.
- No `session:*` key of that session is left in Redis.

## Actual result

- The last request answers 200 with Maya's account. The session is still in Redis.

## Acceptance criteria

- [ ] After `POST /api/auth/signout`, the session that signed out no longer exists on the server: its cookie, in any copy, gets 401.
- [ ] The browser is still told to forget the cookie.
- [ ] Only that session ends: the same account signed in on another device stays signed in.
- [ ] Signing out without a session is still fine (204).
- [ ] Signing in keeps working, and still gives a new session each time.

## Environment

- CartWorks 1.0
- Any browser; also with curl

## Activity

**Daniel Reyes** · Nov 27, 2026 11:35
> How long does a session last if nobody ends it? If the answer is "days", this has been open for days for every customer who ever used a shared computer.
