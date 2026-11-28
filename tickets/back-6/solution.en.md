# Solution: Whoever changes a product tells the cache

**Root cause.** The shop keeps product pages and listings in Redis for five minutes (`server/src/productCache.ts`), so most visits never reach PostgreSQL. A cache like this is only correct if every change to a product removes what was cached about it. Placing an order, approving a return, posting a review, adding and deleting a product all call `cache.invalidate`. Editing a product in the store admin (`PATCH /api/admin/products/:id`) saved the row and did not. The shop then served the old copy until its five minutes ran out. The cart was right because quotes read the database directly.

## Step by step

1. **Reproduce it** with the four `curl` commands of the ticket: the last one still answers `6200`.
2. **See the cache.** `redis-cli -u "$REDIS_URL" keys 'product*'` shows `product:cast-iron-teapot` and the `products:…` listings. `ttl product:cast-iron-teapot` counts down from 300.
3. **Read the contract of the cache** in `productCache.ts`: `getProduct` and `getList` read through it, and `invalidate(slug)` forgets one product and every listing.
4. **Find the writer that forgets.** `grep -n "cache.invalidate" server/src -r` lists the callers; the `PATCH` route of products in `server/src/routes/admin.ts` is not among them.
5. **Invalidate after saving:**

   ```ts
   await products.save(product);
   // Without this the shop would go on showing the old price for up to five minutes.
   await cache.invalidate(product.slug);
   res.json(await adminProductView(product));
   ```

   The order matters: save first, then invalidate. The other way round, a visitor could read between the two and put the old row back in the cache for five more minutes.

The reference also adds a regression test, `server/src/routes/priceCache.test.ts`: after a change by the team, the product page and every cached listing show the new price, a hidden product leaves the shop at once, and the team gets the saved product back.

Then run `npm test`, repeat the `curl` commands, and move the card to **In QA**.
