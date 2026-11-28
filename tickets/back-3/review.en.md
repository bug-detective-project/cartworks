# Code review: CW-203, signed in is not the same as allowed

The door asked for a key and then opened every room. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- Two questions protect data: **who are you** (authentication) and **may you see this** (authorization). The route answered only the first.
- The id in the address comes from the visitor. Anything the visitor can type, they can change.
- The list route was safe because it filters by the customer. The single-order route used the same loader without that filter, and looked finished because every test with the right customer passed.
- Sequential ids made it trivial to walk through every order. They did not cause the bug; they made it easy to use.

## Why the reference fix is right

- The check is on the server, where the data leaves. No screen can be relied on to hide it.
- It allows exactly the two groups the shop named: the customer of the order and the team.
- "Not yours" and "does not exist" get the same 404 with the same body, so the answers reveal nothing about which numbers are orders.
- The 401 for a visitor without a session still comes first, from `requireUser`.

## Compare with your fix

- Did you answer 403 for another customer's order? It is honest, and it confirms that the order exists: a visitor can map which numbers are real. The ticket asks for the same answer as a missing order.
- Did you hide the link or redirect in the client when the order is not the customer's? The API still answers anyone with `curl`.
- Did you filter by the customer for everyone, the team included? The store admin's **View** button now shows "Order not found" to Nora and Daniel.
- Did you compare `order.customer.email` with the e-mail of the session? It works until a customer changes their e-mail between the two reads; the id is the identity.
- Did you switch to random order ids instead of checking the owner? Harder to guess is not the same as protected: the address of an order ends up in e-mails, in browser history and in screenshots sent to support.
- Did you look for the same mistake nearby? The return request (`POST /api/orders/:id/returns`) and the saved addresses take an id from the visitor too. They are checked; it is worth knowing why.
