# Code review: CW-105, two names for one field

The server and the form were talking about the same box on the screen with different words, and a cast made sure nobody was told. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- The contract (`server/openapi.yaml`) is where the names of the API live: the address has `zip`.
- The checkout form had its own name for it, `zipCode`, and translated on the way out (`zip: zipCode`). Nobody translated on the way back.
- The error from the server was stored under a name no input reads. `setError(field as keyof ShippingValues, …)` compiled because the cast tells TypeScript to stop checking.
- The checkout also had its own copy of the address inputs, so the fix that the account page already had (shared fields, shared error handling) never reached it.

## Why the reference fix is right

- One vocabulary: the form uses the contract's names, so a field error from the server always finds its field, with no table to keep in step.
- It reuses `AddressFields` and `applyServerErrors`, which are typed by the field names. The mismatch that caused this bug is now a compile error.
- An error for something the form does not show is not lost: it comes back as a message for the notice at the top.
- The request is simpler: the address is sent as the form holds it.

## Compare with your fix

- Did you add a line like `if (field === 'zip') setError('zipCode', …)`? It works for this field, and the form still speaks another language than the API: the next renamed field brings the bug back.
- Did you rename the field on the server, or in the contract, to `zipCode`? The saved addresses, the mobile partner and every other client of the API use `zip`. The contract is not the side that should move.
- Did you show the server's message in the red notice at the top instead of on the field? The customer learns the reason, and a screen reader user still does not know which field to correct. The ticket asks for the field.
- Did you check the delivery area in the browser, with a copy of the server's list of ZIP prefixes? The message shows, and the two lists will disagree the first time the shop starts delivering to Hawaii.
- Did you keep the cast? Ask what it is protecting you from.
