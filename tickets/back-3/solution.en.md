# Solution: Knowing who asks is not knowing what they may see

**Root cause.** `GET /api/orders/:id` is behind `requireUser`, so only a signed-in account reaches it: that is **authentication**. It then loaded the order by its id and returned it, without asking whether that account may see that order: **authorization** was missing. Order ids are small numbers that go up by one, so any customer could read every order by counting.

## Step by step

1. **Reproduce it** as Jordan: `GET /api/orders/1` returns Maya's order.
2. **Read the route** in `server/src/routes/orders.ts`. It calls `loadOrder(dataSource, Number(req.params.id))` and answers with whatever it finds.
3. **Decide who may see an order**: its customer, and the shop's team (staff and owner), who open orders from the store admin.
4. **Check it in the route**, and answer the same thing as for an order that is not there:

   ```ts
   router.get('/orders/:id', async (req, res) => {
     const user = currentUser(res);
     const order = await loadOrder(dataSource, Number(req.params.id));
     // An order is its customer's and the team's. For anyone else it does not exist: the answer
     // does not even tell that the number is taken.
     if (!order || (order.userId !== user.id && user.role === 'customer')) {
       throw new NotFoundError('Order not found');
     }
     res.json(orderView(order));
   });
   ```

5. **Check the three kinds of visitor**: the customer (200 on their own, 404 on others), staff and owner (200 on any), nobody signed in (401, from `requireUser`).

The reference also adds a regression test, `server/src/routes/orderOwner.test.ts`: a customer opens their own order, gets the same 404 for another customer's and for one that does not exist, the team opens any, and the list has only the customer's own.

Then run `npm test`, try the address with another number, and move the card to **In QA**.
