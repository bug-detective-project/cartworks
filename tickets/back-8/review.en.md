# Code review: CW-208, the fix that made it look fine

Somebody had already "fixed" this once, at the place where it showed. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- The site's form refuses an empty name, and for a while that was the only client. A rule that lives only in a form is a rule for that form: the API is the door every client uses.
- The server did trim the name, and then kept going with what was left, which was nothing.
- The column allowed `NULL`, so the database had no objection either.
- The first repair was made where the problem was seen: the views. A default value at the way out turns a visible error (an empty name) into an invisible one (a plausible wrong name), and the bad rows keep arriving.

## Why the reference fix is right

- It refuses the name at the entrance, with the 422 on the field that every form of the shop already shows, before the account exists.
- The column is `NOT NULL` again, so the rule holds for any code path, including the ones not written yet. Validation in the route is the polite answer; the constraint is the guarantee.
- With the cause closed, the disguise is removed and not left "just in case": a `?? 'Customer'` that can never run is a lie about the data, and the day it does run it hides the next bug.
- The types agree again: `name: string` from the entity to the answer.

## Compare with your fix

- Did you only change the text ("Customer" to "Guest", or to the email)? The same repair as before, with another word.
- Did you add the check in the route and leave the column nullable and the three `?? 'Customer'`? Gate 2 passes, and the ticket's cause is closed for this route. The schema still says an account may have no name, and the code still plans for it.
- Did you change the entity and not the migration? `npm test` tells you: a test compares what the entities describe with what the migrations build.
- Did you tighten the contract with a `pattern` on `name` and leave the route as it was? The validator now answers with its one general message ("This is not a valid value"), and the route still trusts whatever gets past it. Both layers are fine; the route's own check is the one the screens were written for.
- Did you fix the form on the site? It was never broken.
- Did you think about the accounts that already have no name? Here the database is rebuilt, so there are none. In production that question comes before the `NOT NULL`: ask the people for a name at their next sign-in, or fill it from somewhere honest. "Customer" is not a name.
