# CartWorks

The online shop of Alder & Finch, a kitchen and home goods store: the shop window, the cart, coupons,
checkout with Pay in 4, orders and returns, the customer's account, and the store admin with roles.
It is a game project of [Bug Detective](https://github.com/bug-detective-project): this branch
(`main`) is the app with every bug fixed; the tickets players get are built from it (see the `qa`
branch).

| Part      | Stack                                                                           |
| --------- | ------------------------------------------------------------------------------- |
| `client/` | React, Vite, React Router, Redux Toolkit, React Hook Form with Zod, CSS Modules |
| `server/` | Node.js, Express 5, an OpenAPI contract, cookie sessions, TypeORM               |
| Database  | PostgreSQL 17                                                                   |
| Cache     | Redis 8 (the sessions and the product cache)                                    |

## Running it

The app needs a PostgreSQL database and a Redis, and reads their addresses from `DATABASE_URL` and
`REDIS_URL`; nothing in the code knows a fixed address. Inside Bug Detective both are already
there: the app starts them next to your workspace and sets the variables.

```sh
npm ci
npm run db:reset   # run the migrations and put the sample shop back
npm run dev        # the shop on http://localhost:5173, the API on http://localhost:3001
```

Outside Bug Detective, start a PostgreSQL 17 and a Redis 8 yourself and set the two variables, for
example `postgres://postgres:cartworks@localhost:5432/cartworks` and
`redis://default:cartworks@localhost:6379` (`services.json` has the settings the game uses: the
Redis runs with a password and a memory limit, both given as arguments of the server). The address
names the user, `default`: `redis-cli -u` refuses an address with a password and no user.

Every sample account signs in with the password `cartworks-demo`:

| Account                        | Role     | What it sees                                    |
| ------------------------------ | -------- | ----------------------------------------------- |
| `maya.thompson@example.com`    | Customer | Four orders, two saved addresses                |
| `nora@alderandfinch.example`   | Staff    | The store admin: orders, products and coupons   |
| `daniel@alderandfinch.example` | Owner    | The store admin, and the people and their roles |

| Command                                   | What it does                                                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                             | Starts the API and the client, both reloading on change                                                              |
| `npm run db:reset`                        | Drops the tables, runs the migrations, puts the sample shop back and empties the Redis                               |
| `npm run db:migrate`                      | Applies the migrations still to apply and keeps the data that is there                                               |
| `npm test`                                | Runs every test (the server's tests use a database of their own, `cartworks_test`, and the second database of Redis) |
| `npm run contract:types -w client`        | Writes the client's types again from the contract                                                                    |
| `npm run lint` / `npm run lint:fix`       | ESLint, which also formats the TypeScript files                                                                      |
| `npm run format` / `npm run format:check` | Prettier, for every other file                                                                                       |

`CARTWORKS_TODAY` (`YYYY-MM-DD`) fixes the shop's day, so installment dates, coupon validity and
return deadlines are always the same; the QA sets it to Friday, 2026-11-27. Without it the shop uses
today, in New York's time zone, and the sample orders are dated around today.

## Looking at the data

```sh
psql "$DATABASE_URL"            # the tables: \dt, then select * from orders;
redis-cli -u "$REDIS_URL"       # the sessions (session:*) and the product cache (product:*, products:*)
```

In VS Code, the SQLTools extension and its PostgreSQL driver (recommended by this project) connect
to the same database. Columns are snake_case in the database (`price_cents`) and camelCase in the
code (`priceCents`).

## How it is organized

- **The contract comes first.** `server/openapi.yaml` describes every request and every answer of
  the API. The server checks each request against it before a route runs
  (`server/src/contract.ts`), the tests check the answers (`server/src/test/contract.ts`), and the
  client's types are generated from it (`client/src/api/schema.d.ts`, never edited by hand). To
  change the API, change the contract first, then `npm run contract:types -w client`.
- **Money is whole cents** in the database, in the API and in the client's state. Only a screen
  formats it (`client/src/format.ts`). The numbers of the shop are in one place,
  `server/src/money.ts`: 7% of tax, shipping of $6.95 below $75.00 of goods, four installments two
  weeks apart.
- **The cart lives in the browser** (Redux Toolkit, `client/src/store/`), is saved in
  `localStorage` and follows the other tabs of the shop (`cartStorage.ts`). It holds what the shop
  showed when a product was added; the server never trusts it. Checking a coupon, quoting a cart
  and placing an order all price the cart again from the database (`server/src/orders.ts`). When
  the quote differs from the cart (a price the shop changed, a coupon it stopped accepting), the
  cart follows the server and a notice says what changed (`useQuote`, `CartNotices`). The checkout
  sends the total it showed, and the server refuses the order (409) if that is not the total
  anymore.
- **One rule for coupons.** `applyCoupon` in `server/src/coupons.ts` is asked by the three routes
  that deal with a coupon. In the client, the drawer, the cart page and the checkout all use the
  `useCoupon` hook, and the totals always come from the server's quote (`useQuote`).
- **An order is all or nothing.** The order, its lines, its installments and the stock it takes are
  written in one transaction, with the products locked first, so the last units are never sold
  twice (`placeOrder` in `server/src/orders.ts`).
- **Sessions are cookies.** The browser holds an id it cannot read from a script; what the id means
  is in Redis (`server/src/session.ts`). Signing out ends the session on the server. When the
  server stops recognizing a session (any request answered with 401), the client forgets who was
  signed in and a screen that needs an account asks to sign in again (`client/src/api/http.ts`). An account's
  role (`customer`, `staff`, `owner`) is read from the database on every request
  (`server/src/auth.ts`).
- **The product cache** (`server/src/productCache.ts`) keeps a product page and the listings in
  Redis for five minutes. Whatever changes a product (the store admin, an order, a return, a new
  review) tells the cache, so the shop shows the new price or stock at once.
- **The database changes by migrations** (`server/src/migrations/`), never from the entities
  (`synchronize` is off). The entities (`server/src/entities/`) are TypeORM classes with
  decorators, which is why the server runs through SWC
  (`node --import @swc-node/register/esm-register`). A new migration goes at the end of
  `migrations/index.ts`; `npm run db:reset` runs them all on an empty database, and
  `npm run db:migrate` applies the new ones on the data that is there. A test checks that the migrations leave
  the tables exactly as the entities describe them.
- **Addresses** are read and written by one module, `server/src/addressRepository.ts`, always
  within the customer they belong to.
- **Returns** are asked by the customer for a delivered order, for 30 days from its first
  delivery, and decided by the shop's team in the store admin. The refund is the price of what
  goes back, less the part of the coupon it carried, plus its tax, and never more than what is left
  of what was paid for the goods (`server/src/returns.ts`). The order is locked while a request is
  written, so the same units are never held twice. A delivered order cannot be canceled.
- **Text of spaces only** passes the contract's `minLength`, so the server trims what it stores and
  refuses, on its field, a text left with nothing (`server/src/text.ts`).
- **A product's address** (its slug) is made from its whole name (`server/src/slug.ts`) and never
  changes with it; the sample products have shorter ones, which name their photos.
- **A review is plain text.** The server keeps it exactly as written, and the page gives it to
  React as text; only `**bold**` is read in it (`client/src/reviewText.tsx`).
- **Forms** use React Hook Form with Zod (`client/src/forms/`). Their fields are named as the
  contract names them, so an error the server puts on a field shows on that field
  (`serverErrors.ts`).
- **The API** (`server/src/routes/`) answers only `localhost` and `127.0.0.1`. Express 5 hands what
  an async route throws to the error handler of `server/src/app.ts`, which answers in JSON and logs
  only what nobody planned for.
- **The shop's filters** (department, price, rating), the search and the order live in the address
  (`client/src/shopFilters.ts`): every choice is a link, and the server does the filtering
  (`GET /api/products`). Prices in the address are cents, like everywhere else.
- **Screens** are supported down to 375px wide. Below 768px the header's menu collapses and the
  tables of the store admin turn into cards; below 1024px the shop's filters are a panel behind a
  button. The colors are tokens in `client/src/index.css`; each
  component has its CSS Module, and the shared pieces are in `client/src/components/ui.module.css`.
- **The photos** are from Wikimedia Commons, under free licenses; `client/public/images/CREDITS.md`
  lists each one.

## License

[PolyForm Noncommercial 1.0.0](LICENSE).
