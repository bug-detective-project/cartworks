# Code review: CW-211, the promise and the server

Two answers drifted from the contract, each for a reason that sounded helpful. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- "Ready for the screen" is a tempting reason to format on the server. The server does not know which screen: the site formats from cents, the mobile app has its own locale, a report wants to add the numbers up.
- "Tell the screen why, with a 200" skips the one thing every HTTP client checks first. A status is part of the answer. Clients, caches, logs and generated code all read 2xx as "it worked".
- The contract checks **requests** on every call. Nothing checked these two **answers**: the server can break a promise that the validator never sees.
- The client's types are generated from the contract (`client/src/api/schema.d.ts`), so TypeScript was sure `salesTodayCents` was a number. Types describe what was promised, not what arrived.

## Why the reference fix is right

- The server goes back to the contract, so every client is fixed at once: the site, the partner's app, and whoever comes next. No client had a bug.
- Money stays in whole cents from the database to the answer: no division, no text, nothing to round.
- The refusal uses the same error class as every other route, so it has the same shape (`error`, `fields`) and the form needed no change.
- The regression test compares the answers with the contract file, not with a copy of it written in the test.

## Compare with your fix

- Did you fix the screens (parse the dollars in the admin, read `changed` on the account page)? The site works and the partner's app still breaks. You also wrote a second, private contract between one screen and one route.
- Did you change `openapi.yaml` to describe what the server does? The promise was made to people who already wrote code against it. Changing a contract is a conversation and a new version, never the way to close a bug. Gate 2 judges by the published contract.
- Did you send `Math.round(parseFloat(text) * 100)`? Cents went to dollars, to text, to a float and back. It lands on the right number most days. The number was already there.
- Did you answer the wrong password with 401? Look at `client/src/api/http.ts`: a 401 on a signed-in request means "the session ended" and signs the customer out. And 400 would lose the `fields`. The contract says 422.
- Did you check only these two routes? It is what the ticket asks. If you want to know how the others are doing, the server's tests have `expectContract`: it is cheap to call on any answer.
