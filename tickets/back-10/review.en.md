# Code review: CW-210, what the specification did not say

The specification had five lines and a table. The route answers more questions than that. Here is the reference approach, so you can compare it with yours.

## Why it is built this way

- The rules live in `server/src/returns.ts` as plain functions (an order, some lines, a day in; an answer out). They are tested without a server and read like the specification.
- The route does the three things only a route can do: find out who is asking, hold the order while it checks and writes, and turn a refusal into the right status.
- What the customer paid is read from the **order line** (`unitPriceCents`, `discountCents`), never from the product: prices change after an order is placed.
- The check and the write share one transaction with the order row locked. Without it, two requests for the last cup both see "one left" and both are written. That is Daniel's customer with the two e-mails, in a faster version.

## The cases nobody wrote down

The reference had to decide these. None of them was in the card.

| Case | What the reference does | Why |
| --- | --- | --- |
| More units than the line has | 409 | The same family as "too late": the request is understood, the order does not allow it |
| Units a pending or approved request already holds | 409 | `returnableQuantity` already told the customer they were not free |
| The same line twice in one request | The quantities add up, then the rule above | Otherwise two lines of one unit pass where one line of two fails |
| An item that belongs to another order | 422 on `items` | The body is wrong for this order, and the dialog shows `fields.items` |
| A refused request | Its units are free again | The order page shows the button again; the server has to agree with it |
| A reason of spaces only | 422 on `reason` | The team reads the reason to decide |
| The shop's team asking for a customer | 404 | "Who bought asks." The team has its own side: the decision |
| Units returned one request at a time | The last request gets what is left | Each line rounds its own tax: 42.27 + 42.27 is one cent more than the 84.53 paid |
| Two requests at the same moment | The second waits and is refused | See above |

## Compare with your solution

- Did you answer 403 to another customer? It says the order exists. Everywhere else this API answers 404 for an order that is not yours.
- Did you count the 30 days with `Date` and milliseconds? The shop has its own calendar (`today()`, `daysBetween`): a server in another time zone, or a night when the clocks change, moves your window by a day.
- Did you compare the quantity only with what was bought? Ask for the same cup twice, in two requests.
- Did you skip the limit of what was paid? Buy two French presses and send them back one at a time.
- Did you ask the product for its price? Change the price in the store admin and ask for a return of last month's order.
- Did you write the request and its items without a transaction? A failure between the two leaves a request with no items, which the team can approve.
- Did you answer different statuses from the reference for the unwritten cases? That can be just as right. What matters is that you decided: each one is refused on purpose, creates nothing, and tells the customer something they can read.

On a real team, the cheapest way to settle most rows of that table is a question on the card before the first line of code. Leo would have answered in a minute.
