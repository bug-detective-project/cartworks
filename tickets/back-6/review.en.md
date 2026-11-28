# Code review: CW-206, a copy that nobody told

The database had the new price and the shop was reading an older copy. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- A cache is a second copy of the data. The moment the original changes, the copy is wrong until someone removes it or it expires.
- This cache expires after five minutes and relies on its writers to remove entries earlier: "explicit invalidation".
- That is a rule every writer has to remember, and one writer, the most obvious one, did not. Nothing fails when the call is missing: the route saves, answers 200, and the admin (which reads the database) shows the new value.
- Two readers disagreeing (the page from the cache, the cart from the database) is the typical signature of a stale cache.

## Why the reference fix is right

- It uses the mechanism the cache already has, in the place where the change happens.
- `invalidate` removes the product's page **and** all listings, because any listing may contain the product, and the route does not need to know which.
- It runs after the save, so nothing can re-cache the old row in between.
- Reads stay cached: the shop still answers most visits without the database.

## Compare with your fix

- Did you lower the cache's lifetime to a few seconds? The window got smaller and is still there, and the database now takes almost every read: the cache no longer earns its keep.
- Did you remove the cache from the product routes? Correct and slow, and not what was asked: the last criterion says reads stay cached.
- Did you delete only `product:<slug>`? The product page is right and the shop's lists still show the old price.
- Did you write the new product into the cache instead of deleting the entry? It can work for the page, and the listings (sorted, filtered, searched) would each need rebuilding. Deleting and letting the next read rebuild is simpler and cannot get the shape wrong.
- Did you call `FLUSHDB`? The sessions live in the same Redis: everybody was just signed out.
- Did you invalidate before saving? Read the two lines again and imagine a visitor arriving between them.
