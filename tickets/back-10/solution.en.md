# Solution: A return request, rule by rule

**What was missing.** The contract, the tables, the screens and the team's decision were there. The route that creates the request, `POST /api/orders/:id/returns`, was not, and neither were the rules that say when a return can be asked for and how much it promises back.

## Step by step

1. **Read what the contract fixes:** `requestReturn` in `server/openapi.yaml`. The body is `{ items: [{ orderItemId, quantity }], reason }`; the answers are 201 with a `ReturnRequest`, 401, 404, 409 and 422.
2. **Put the rules in `server/src/returns.ts`**, next to `refundCents`, as functions that know nothing about HTTP:

   ```ts
   export const RETURN_WINDOW_DAYS = 30;

   export function returnProblem(order, items, today): 'not_delivered' | 'too_late' | 'too_many' | undefined {
     if (order.status !== 'delivered' || order.deliveredOn === null) return 'not_delivered';
     if (daysBetween(order.deliveredOn, today) > RETURN_WINDOW_DAYS) return 'too_late';
     if (items.length === 0 || items.some((item) => item.quantity < 1 || item.quantity > item.bought - item.alreadyReturned)) return 'too_many';
     return undefined;
   }

   export function requestRefundCents(order, lines, alreadyPromisedCents): number {
     const left = order.subtotalCents - order.discountCents + order.taxCents - alreadyPromisedCents;
     const asked = lines.reduce((sum, line) => sum + refundCents(line.item, line.returned), 0);
     return Math.max(0, Math.min(asked, left));
   }
   ```

   `> RETURN_WINDOW_DAYS` keeps the 30th day inside the window. `alreadyReturned` is what `heldByReturns(order)` counts for the line: the units that pending and approved requests hold.
3. **Create the route**, `server/src/routes/returns.ts`, and register it in `server/src/app.ts` (`app.use('/api', returnRoutes(deps.dataSource))`). Inside one transaction:

   ```ts
   const request = await dataSource.transaction(async (manager) => {
     // Only who bought asks. For anyone else, the team included, the order is not there.
     const mine = await manager.findOne(Order, { where: { id, userId: user.id }, lock: { mode: 'pessimistic_write' } });
     if (!mine) {
       throw new NotFoundError('Order not found');
     }
     const order = (await loadOrder(manager, id))!;
     const held = heldByReturns(order);
     const lines = [...wanted].map(([orderItemId, quantity]) => {
       const bought = order.items.find((item) => item.id === orderItemId);
       if (!bought) {
         throw new UnprocessableError({ items: 'This item is not part of the order' });
       }
       return { bought, quantity };
     });
     const problem = returnProblem(order, lines.map((line) => ({ quantity: line.quantity, bought: line.bought.quantity, alreadyReturned: held.get(line.bought.id) ?? 0 })), today());
     if (problem) {
       throw new ConflictError(returnMessage(problem));
     }
     // … save the ReturnRequest and one ReturnItem per line
   });
   res.status(201).json(returnView(request));
   ```

   - `wanted` is a `Map` built from the body, adding up the quantities of a line that comes more than once.
   - The lock on the order row makes two requests for the same units wait for each other: the second one reads what the first already holds.
4. **Save the request** with `status: 'requested'`, `requestedOn: today()`, `decidedOn: null` and `refundCents: requestRefundCents(order, lines, promised)`, where `promised` is the sum of `refundCents` of the order's requests that were not refused. Then one `ReturnItem` per line.
5. **Try the cases** of the card and of Nora's comment with `curl`, and the button on the order page. `npm run db:reset` between tries.

The reference also adds a regression test, `server/src/routes/returnRequest.test.ts`: the request and its 2119 for one cup, the refusals (not delivered, the 31st day, more than was bought, an item of another order, another customer, a reason of spaces only), a refused request that holds nothing, two requests arriving together, the limit of what was paid, and the approval that gives the stock back.

Then run `npm test`, and move the card to **In QA**.
