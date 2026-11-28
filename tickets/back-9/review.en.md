# Code review: CW-209, changing a table that has people in it

The code change is small. The part that deserves the care is the rows that were already there. Here is the reference approach, so you can compare it with yours.

## Why it is built this way

- A migration on an empty table describes a shape. A migration on a table with data is also a **program that runs once on that data**, and nobody gets to run it twice on the real thing.
- Add, fill, require, drop: each step leaves the table valid. A required column cannot be added to rows that have nothing to put in it, and a column dropped before the copy takes the data with it.
- The migration runs inside a transaction, so if a line fails to split in the middle, the table is as it was and the migration is not recorded as applied.
- `unit` is the one optional part and is stored as `NULL` when missing. `NULL` says "there is none"; an empty text says "there is one, and it is empty".
- The repository was the only module that knew about `line`. That is why the rest of the server, the contract and the screens did not change at all: the change of storage stayed behind one door.

## Compare with your solution

- Did you change the first migration instead of adding one? `npm run db:reset` works and `npm run db:migrate` says "nothing to migrate" on every database that already exists. A migration that ran is history. Correcting the first migration is fine only while every database is still rebuilt from zero; here the ticket is the data that exists.
- Did you add the columns as `NOT NULL DEFAULT ''`? It runs, and every row the fill misses keeps an empty street that looks like data. Optional first, required after the fill, makes the database tell you if a row was missed.
- Did you split in SQL (`split_part`, `regexp_split_to_array`)? A good choice on a big table: one statement, no row-by-row traffic. Check the two things the function in TypeScript got for free: three parts or four, and the spaces to spare.
- Did you call `splitAddressLine` from the migration, as the reference does? It is the shortest road, with a price: if someone changes that function next year, this migration changes meaning. Teams that worry about it copy the function into the migration file, frozen.
- Did you keep `line` "just in case"? Two places now say what the address is, and the next save updates one of them. The safety net of a migration is a backup and a `down`.
- Did you write `down`? Nobody plans to use it, and the night it is needed is not the night to write it.
- Did you try it on the ugly lines before sending it to QA? That was Daniel's whole comment.

On a shop with visitors around the clock, this would go out in more than one release: add and fill while the old code still runs, switch the code, drop the old column later. One migration is enough for a shop that can close for a minute.
