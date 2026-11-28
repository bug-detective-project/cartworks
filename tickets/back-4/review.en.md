# Code review: CW-204, the request chose its own columns

A form with three fields was saved by code that accepted any number of them. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- The body of a request is whatever the sender wrote. A TypeScript type on `req.body` is a statement about what the code expects, with no effect at run time.
- The API is tolerant on purpose: fields the contract does not name pass validation, so clients of different versions keep working. Tolerating a field is not the same as using it.
- `Object.assign(user, body)` turned that tolerance into a write: every key in the request became a column of the account.
- `role` lives on the same row as the name. One line of convenience code connected the profile form to the permission system.

## Why the reference fix is right

- It names what may change, three fields, and reads only those. Everything else is closed by default, including columns that do not exist yet.
- Each field is assigned after its own check, so the checks cannot be bypassed by sending the value under another key.
- The account that changes is always the one of the session (`currentUser`), never one named by the request.
- Changing roles stays where it belongs: an admin route that asks who is calling.

## Compare with your fix

- Did you delete `role` from the body before the `Object.assign`? Role is closed, and `id`, `passwordHash` and `joinedOn` are still open. With `id`, the request saves over **another account**. A list of forbidden fields is never finished.
- Did you answer 400 or 422 when `role` is present? It is a reasonable choice in general, but here the acceptance criteria say it is ignored, and the contract lets unknown fields pass for a reason. And the other columns still need closing.
- Did you tighten the contract (`additionalProperties: false`) and keep the `Object.assign`? The door is closed today by a setting in another file. The route should be safe on its own.
- Did you check the role in the client, and hide the Admin link from customers? The link was never the problem.
- Did you look at the other routes that save what a request sends? Saved addresses and the admin's product form build their objects field by field. That is the pattern to copy.
