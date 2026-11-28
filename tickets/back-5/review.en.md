# Code review: CW-205, five writes that had to be one

The customer was told "no", and the database had already said "yes" to half of the order. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- An order is several rows in several tables: the order, its lines, its installments, and a change of stock per product. They only make sense together.
- Each of them was written by its own statement, and each statement was final the moment it ran.
- The stock check sat between the writes. A failure in the middle stopped the function, not the writes already made.
- The API answer was correct, so the screen looked right and nobody saw the half order until the store admin listed it.

## Why the reference fix is right

- A transaction makes "all or nothing" the database's job. A throw anywhere, for any reason (stock, a broken connection, a bug written next year), leaves nothing behind.
- The checks come before the writes, so in the normal refusal nothing is written at all.
- The products are locked while their stock is read and taken, so two customers cannot both buy the last unit.
- The locks are taken in a fixed order, which avoids deadlocks between orders that share products.

## Compare with your fix

- Did you move the stock check to the top and leave the writes outside a transaction? The case of the ticket is fixed. A failure in any later write (the connection drops after the order row) leaves the same half order, and two orders at once can still pass the check together.
- Did you clean up in a `catch` (delete the order, add the stock back)? The cleanup can fail too, and for a moment the half order is visible to everyone. Undoing by hand what the database can undo for you is more code and less safe.
- Did you open a transaction and keep using `dataSource.manager` or a repository inside it? Those statements run outside the transaction, on another connection. Everything must go through the `manager` the callback receives.
- Did you check the stock without a lock? Two requests read 3, both subtract 2, and the shop sold four of three.
- Did you take the stock with `product.stock -= n; save(product)` instead of an atomic decrement? Without the lock it overwrites what another order just wrote.
- Did you catch the error inside the transaction and return normally? The transaction then commits.
