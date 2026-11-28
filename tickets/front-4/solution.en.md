# Solution: Go back to where the visitor was going

**Root cause.** The guard of the protected pages does its part: `RequireAuth` redirects a guest to `/signin` and passes the address they wanted in the navigation state (`from`). The sign-in screen reads `from`, shows the note that promises the checkout, and then ignores it: after a successful sign-in it always navigates to `/`.

## Step by step

1. **Reproduce it.** As a guest with something in the cart, click **Checkout**, sign in: the home page opens.
2. **Follow the redirect.** In `client/src/components/RequireAuth.tsx`, a guest is sent to `/signin` with `state={{ from: location.pathname + location.search }}`.
3. **Read the sign-in screen.** `client/src/pages/SignInPage.tsx` gets `from` out of `useLocation().state`. It is used for the note and nowhere else.
4. **Use it for the navigation:**

   ```tsx
   dispatch(signedIn(await signIn(values)));
   await navigate(from ?? '/', { replace: true });
   ```

   Without a destination (the visitor clicked **Sign in** in the header), `from` is undefined and the shop opens, as before. `replace: true` puts the destination in the place of the sign-in screen in the browser's history, so Back does not return to a form the customer already filled.

The reference also adds a regression test, `client/src/signinReturn.test.tsx`: back to the checkout with the cart, back to an order opened from a link, back to the checkout with what was typed when the session ended in the middle of it, and the shop when there was no destination.

Then run `npm test`, try the path of the ticket, and move the card to **In QA**.
