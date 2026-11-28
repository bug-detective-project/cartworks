# CW-209: Store the address in parts, without losing any that is already saved

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Story |
| Status | To Do |
| Priority | Medium |
| Reporter | Nora Whitfield (Store operations) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (database, addresses) |
| Labels | `database`, `migration`, `addresses`, `typeorm` |
| Sprint | CW Sprint 1 |
| Created | Nov 27, 2026 16:00 |

## Description

I am planning the delivery routes for December and I need to count our customers by city and by ZIP code. The reporting tool reads the database, and there the address is one line of text:

```
214 Haywood Rd, Apt 3B, Asheville, NC 28806
```

The site shows street, unit, city, state and ZIP in separate fields, so I thought they were stored that way. They are not: the API takes that line apart every time it reads an address, and glues it back every time it saves one.

Please change how the addresses are stored. Customers have addresses saved already, and I do not want to lose or mangle a single one.

## What is already there

- The table `addresses` has the column `line` (`street[, unit], city, ST ZIP`); the entity is `server/src/entities/Address.ts`.
- `server/src/addressRepository.ts` is the only module that touches that table. It joins the parts when it writes and splits the line at every read (`joinAddressLine`, `splitAddressLine`). The rest of the server, the contract and the screens already work with `street`, `unit`, `city`, `state` and `zip`.
- The migrations are in `server/src/migrations/`, listed in order in `index.ts`. `npm run db:migrate` applies the ones a database has not run yet and keeps its data. `npm run db:reset` throws everything away and builds the sample shop from the first migration.

## What to build

1. **A new migration**, after the first one, that:
   - adds the columns `street`, `unit`, `city`, `state` and `zip` to `addresses`;
   - fills them, for every address that exists, from its `line`;
   - makes `street`, `city`, `state` and `zip` required (`unit` stays optional: an address without one has none);
   - drops the column `line`.

   Its `down` does the way back: the line again, from the parts.
2. **The entity** `Address` with the five columns in place of `line`.
3. **The module** `addressRepository` reading and writing the columns, with no taking apart at every read.

## The lines that exist

| `line` | street | unit | city | state | zip |
| --- | --- | --- | --- | --- | --- |
| `214 Haywood Rd, Apt 3B, Asheville, NC 28806` | 214 Haywood Rd | Apt 3B | Asheville | NC | 28806 |
| `502 Merrimon Ave, Asheville, NC 28804` | 502 Merrimon Ave | *(none)* | Asheville | NC | 28804 |
| `76 Main St, Black Mountain, NC 28711` | 76 Main St | *(none)* | Black Mountain | NC | 28711 |
| `1200 E. Main St, Durham, NC 27701-4421` | 1200 E. Main St | *(none)* | Durham | NC | 27701-4421 |

The first version of the form kept the spaces as people typed them, so some old lines have spaces to spare:

```
  9  Elk Mountain Rd ,  Unit  2 ,  Weaverville ,  NC   28787 
```

That one is `9 Elk Mountain Rd`, `Unit 2`, `Weaverville`, `NC` and `28787`: the parts are stored without the extra spaces, as the shop shows them today.

Every line has a street, a city, a state and a ZIP code; the unit is the only part that may be missing.

## Steps to check

In the VS Code terminal, before you change anything, look at what is stored:

```sh
psql "$DATABASE_URL" -c "select id, user_id, label, line from addresses order by id"
```

With your migration written:

```sh
npm run db:migrate
psql "$DATABASE_URL" -c "select * from addresses order by id"
```

Then open **Profile and addresses** on the site (in the account menu at the top), signed in as `maya.thompson@example.com` (password `cartworks-demo`): her two addresses are there, as before.

## Acceptance criteria

- [ ] `npm run db:migrate`, on a database whose addresses are one line each, stores every one of them in parts: none lost, none added, each with the customer, the label and the "default" mark it had.
- [ ] An address without a unit has no unit afterwards; the city does not slide into its place.
- [ ] Lines with spaces to spare end up as clean parts, like the example above.
- [ ] The column `line` no longer exists, and no column holds the whole address.
- [ ] For every saved address, the API answers what it answered before. Saving, changing and removing addresses keep working.
- [ ] `npm run db:reset` still builds the sample shop, and `npm test` passes.

## Environment

- CartWorks 1.0
- PostgreSQL 17

## Activity

**Daniel Reyes** · Nov 27, 2026 16:20
> This runs once on the real database, at night, and the shop opens the next morning with whatever it left there. Try it first on data that looks like ours, including the ugly lines.
