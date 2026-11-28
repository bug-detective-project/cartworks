# Solution: Every tab listens to the cart the others save

**Root cause.** `localStorage` is shared by the tabs, and each tab keeps its own cart in memory. A tab read the stored cart only when it opened and wrote its whole cart on every change. It never listened for what the other tabs wrote, so a tab that was open before an item was added still had the old cart, and its next change saved that old cart over the new one.

## Step by step

1. **Reproduce it** with two tabs, as in the ticket.
2. **Read how the cart is stored.** `main.tsx` creates the store from `loadCart()` and calls `persistCart(store)`. Nothing else touches the stored cart.
3. **See the gap.** Nothing in the client handles the browser's `storage` event, which every other tab receives when one tab writes.
4. **Listen to it**, in `client/src/store/cartStorage.ts`:

   ```ts
   export function syncAcrossTabs(store: CartStore): () => void {
     const onStorage = (event: StorageEvent) => {
       if (event.key === CART_KEY || event.key === null) {
         store.dispatch(replaced(parseCart(event.key === null ? null : event.newValue)));
       }
     };
     window.addEventListener('storage', onStorage);
     return () => window.removeEventListener('storage', onStorage);
   }
   ```

   `replaced` is the reducer that takes a whole cart. `parseCart` is the same check `loadCart` uses, so a value that is not a cart becomes an empty cart instead of breaking the tab. `event.key === null` is what a tab receives when another one clears the storage.
5. **Start listening** in `client/src/main.tsx`, next to `persistCart(store)`: `syncAcrossTabs(store);`.

`persistCart` already skips writing a value that is already stored, so the tab that receives a cart does not write it back and start an endless exchange between the tabs.

The reference also adds a regression test, `client/src/store/cartTabs.test.ts`: a change from another tab replaces this tab's cart and the next change keeps it, an emptied cart is followed, other keys are ignored, and nothing is written back.

Then run `npm test`, try the two tabs again, and move the card to **In QA**.
