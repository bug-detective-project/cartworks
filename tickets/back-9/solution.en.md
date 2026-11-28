# Solution: Add, fill, require, drop

**What was missing.** The table `addresses` kept each address on one line of text, and `addressRepository` hid that from the rest of the shop by splitting the line at every read. The work has three parts: a migration that changes the table **and carries the existing rows over**, the entity that describes the new table, and the repository without the splitting.

## Step by step

1. **Look at the data first:** `psql "$DATABASE_URL" -c "select id, label, line from addresses order by id"`. Lines with a unit have four parts between commas, lines without have three.
2. **Create the migration**, `server/src/migrations/1764300000000-SplitAddress.ts`. The timestamp in the name puts it after the first one:

   ```ts
   import type { MigrationInterface, QueryRunner } from 'typeorm';
   import { joinAddressLine, splitAddressLine } from '../addressRepository.ts';

   export class SplitAddress1764300000000 implements MigrationInterface {
     name = 'SplitAddress1764300000000';

     async up(queryRunner: QueryRunner): Promise<void> {
       await queryRunner.query(
         `ALTER TABLE "addresses" ADD "street" text, ADD "unit" text, ADD "city" text, ADD "state" text, ADD "zip" text`,
       );
       const rows: { id: number; line: string }[] = await queryRunner.query(`SELECT "id", "line" FROM "addresses"`);
       for (const row of rows) {
         const { street, unit, city, state, zip } = splitAddressLine(row.line);
         await queryRunner.query(
           `UPDATE "addresses" SET "street" = $1, "unit" = $2, "city" = $3, "state" = $4, "zip" = $5 WHERE "id" = $6`,
           [street, unit, city, state, zip, row.id],
         );
       }
       for (const column of ['street', 'city', 'state', 'zip']) {
         await queryRunner.query(`ALTER TABLE "addresses" ALTER COLUMN "${column}" SET NOT NULL`);
       }
       await queryRunner.query(`ALTER TABLE "addresses" DROP COLUMN "line"`);
     }
   ```

   The order is the point. The columns are born optional, because the rows that exist have nothing to put there yet. They are filled. Only then the four required ones become `NOT NULL`, and only then the old column goes. `splitAddressLine` already deals with the missing unit (`null`) and with the spaces to spare.
3. **Write the way back**, `down`: add `line` as optional, fill it with `joinAddressLine(row)`, make it `NOT NULL`, drop the five columns. The same four moves, mirrored.
4. **Register it** in `server/src/migrations/index.ts`: `export const MIGRATIONS = [Init1764200000000, SplitAddress1764300000000];`.
5. **Run it on the data you have:** `npm run db:migrate`, then `psql "$DATABASE_URL" -c "select * from addresses order by id"`. Count the rows, and look at one without a unit.
6. **Describe the new table in the entity**, `server/src/entities/Address.ts`: in place of `line`, `street`, `city`, `state` and `zip` as `@Column({ type: 'text' })`, and `unit` as `@Column({ type: 'text', nullable: true }) unit!: string | null;`.
7. **Take the splitting out of the repository**, `server/src/addressRepository.ts`: `fields(input)` returns `label`, `street`, `unit: input.unit ?? null`, `city`, `state` and `zip`; `listFor`, `create` and `update` return the rows as the database gives them. `SavedAddress` and `saved(...)` have no use left, and `addressView` in `server/src/views.ts` takes an `Address`.
8. **Check both roads:** `npm run db:reset` (the sample shop, built from zero through both migrations) and `npm test` (one test compares the entities with what the migrations build).

The reference also adds a regression test, `server/src/addressSplit.test.ts`: a database at the first migration, with a line with a unit, one without and one with spaces to spare, goes through the migration and comes out with the right parts and without `line`; and reverting brings the lines back.

Then open **Profile and addresses** on the site, and move the card to **In QA**.
