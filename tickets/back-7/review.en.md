# Code review: CW-207, asking the browser nicely

Signing out told one browser to forget, and left the server remembering. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- With server-side sessions the cookie is only a claim ticket. What matters is the session it points to, kept on the server.
- Clearing a cookie is a request to a browser. It does nothing about copies of the ticket that are somewhere else, and the server cannot know who has one.
- From the customer's own browser it looked perfect: the cookie was gone, the header said "Sign in". The session living on in Redis was invisible from there.
- The helper that ends a session existed. The route did not call it.

## Why the reference fix is right

- The session is removed from the store, so the id stops meaning anything, for every copy at once. This is the reason to keep sessions on the server in the first place: they can be revoked.
- The destroy is awaited, so a 204 means it is done.
- It ends one session, not the account: other devices are not signed out.
- The cookie is still cleared, so the browser does not keep sending an id that means nothing.

## Compare with your fix

- Did you set `req.session.userId = undefined` (or delete it) and leave the session? The copy of the cookie is now a guest, which closes the hole in practice. The empty session stays in Redis until it expires, and "no session left" is what the ticket asks.
- Did you delete every session of the account? Signing out on the phone now signs out the laptop. That is a different feature ("sign out everywhere") and nobody asked for it here.
- Did you call `req.session.destroy()` without waiting for it? The answer can reach the client before Redis is updated: a request sent right after may still get in.
- Did you shorten the session's lifetime instead? The window is smaller, and customers who did not sign out are thrown out sooner. The customer of the ticket did click Sign out.
- Did you only expire the cookie harder (`maxAge: 0`, `expires` in the past)? That is still asking the browser.
