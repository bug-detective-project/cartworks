# Code review: CW-102, shared storage, private memory

Two tabs shared a place to save the cart and never told each other when they saved. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- The cart is saved in `localStorage` so it survives a reload. `localStorage` belongs to the site, not to the tab: every tab reads and writes the same value.
- Each tab works from its own copy in memory. It loaded that copy once, when it opened.
- Saving wrote the whole cart, so the last tab to change anything decided what the cart was, with a copy that could be minutes old.

## Why the reference fix is right

- It uses what the browser already offers: the `storage` event reaches every tab except the one that wrote. No timer, no polling, no server.
- The incoming value goes through the same check as the value read at startup, so a hand-edited or broken value cannot crash a tab.
- The store stays the only source for the screens: the header, the drawer and the cart page update because the store changed, with no code of their own.
- A received cart is not written back (`persistCart` compares before writing), so two tabs never echo each other.

## Compare with your fix

- Did you read `localStorage` again before every write and merge? Two tabs that change the same line still overwrite each other between the read and the write, and a tab that only looks never updates.
- Did you reload the cart on `focus` or `visibilitychange`? It fixes the tab the customer comes back to, and a tab that stays visible (two windows side by side) is still stale.
- Did you poll `localStorage` with `setInterval`? It works with a delay and costs work in every tab forever, for something the browser tells you about for free.
- Did you forget `event.key === null`? Clearing the site's storage in one tab leaves the other with a cart that no longer exists.
- Did you dispatch the stored value without checking its shape? `JSON.parse` of another tab's bad value would break this tab.
