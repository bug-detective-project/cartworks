# Code review: CW-104, the promise the screen did not keep

The sign-in screen knew where the customer was going, said so on the screen, and sent them somewhere else. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- A protected page cannot show itself to a guest, so the guard redirects to the sign-in screen and passes along the address that was asked for.
- The sign-in screen received that address and used it for a message only.
- The navigation after signing in had the home page written in it. One value was read; another was used.

## Why the reference fix is right

- It uses the destination that was already there. No new state, no storage, no query string.
- It works for every protected page at once, the ones that exist and the ones that will: the guard passes the address, the screen follows it.
- It keeps the case with no destination: a visitor who chose to sign in gets the shop.
- It keeps `replace`, so the browser's Back button skips the sign-in screen.

## Compare with your fix

- Did you write `navigate('/checkout')`? The checkout case is fixed, and a customer who opened the link of an order still lands in the wrong place. And a visitor who just clicked **Sign in** now lands on the checkout of an empty cart.
- Did you save the destination in `localStorage` or `sessionStorage` before redirecting? It can work, and it has to be cleaned up in every path (sign in, register, give up), or one day a customer lands on a page they asked for last week.
- Did you remove `replace: true`? Back now shows the sign-in screen to someone who is already signed in.
- Did you navigate before the session was stored (`dispatch(signedIn(…))`)? The protected page would see a guest and send them back to sign in.
- Did you fix the sign-in screen and forget that the guard also passes the query string? An address like `/orders?status=open` should come back whole.
