# Solution: One transaction around the whole order

**Root cause.** `placeOrder` in `server/src/orders.ts` wrote the order in separate steps on `dataSource.manager`: the order row, the installments, and then, line by line, a stock check, the line and the stock it takes. Each write was committed on its own. When a later line found no stock, the function threw, the customer got the right 409, and everything written before the throw stayed in the database: an order with part of its lines, and stock taken for goods nobody bought.

## Step by step

1. **Reproduce it** with the cart of the ticket: 409, and a new order with only the Dutch ovens.
2. **Read `placeOrder`** and write down the order of the writes and of the checks. The checks are in the middle of the writes.
3. **Wrap everything in a transaction.** TypeORM gives the callback a `manager`; every statement made with it is committed together, or rolled back together if the callback throws:

   ```ts
   return dataSource.transaction(async (manager) => {
     const ids = [...new Set(input.items.map((item) => item.productId))].sort((a, b) => a - b);
     const products = await manager.find(Product, { where: { id: In(ids) }, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' } });
     const cart = await priceCart(manager, input, user.id, today, products);
     // …
   });
   ```

4. **Lock the products you read.** `pessimistic_write` is `SELECT … FOR UPDATE`: a second order for the same product waits until the first one finishes and then reads the stock that is left. Locking in the order of the ids keeps two orders with the same products from waiting on each other forever.
5. **Check before writing.** Add up what the cart asks of each product (the same product in two colors is one stock) and compare with the stock; throw the 409 before anything is saved:

   ```ts
   const wanted = new Map<number, number>();
   for (const line of cart.lines) {
     wanted.set(line.product.id, (wanted.get(line.product.id) ?? 0) + line.quantity);
   }
   for (const line of cart.lines) {
     if (wanted.get(line.product.id)! > line.product.stock) {
       throw new ConflictError('Some items are no longer available', { items: stockProblem(line.product) });
     }
   }
   ```

6. **Then write**: the order, all its lines in one `save`, the installments, and the stock of each product once (`manager.decrement(Product, { id }, 'stock', quantity)`).

With the transaction alone the bug is already gone (a throw undoes everything). Checking first and locking make the function easier to trust and close the race for the last units.

The reference also adds a regression test, `server/src/routes/orderAllOrNothing.test.ts`: nothing is stored and no stock is taken when a later item has run out or when the only item is sold out, two orders for the last units give one 201 and one 409, and a good order stores its lines and takes the stock.

Then run `npm test`, repeat the `curl` commands after `npm run db:reset`, and move the card to **In QA**.
