# Solution: Refuse the missing name where it comes in

**Root cause.** `POST /api/auth/register` turned a name of spaces into "no name" (`name.trim() || null`) and created the account anyway, and the column `users.name` accepted `NULL`. Later, instead of closing that door, three views were taught to answer "Customer" when the name was missing (`userView`, `reviewAuthor`, `orderView`). The screens looked fine and the accounts without a name kept being created.

## Step by step

1. **Reproduce it** with the `curl` of the ticket: 201, and the name in the answer is "Customer".
2. **Compare with the database:** `psql "$DATABASE_URL" -c "select id, email, name from users order by id desc limit 3"`. The name of the new row is `NULL`. The word "Customer" is added when the data leaves the server.
3. **Find where the data is born wrong.** In `server/src/routes/auth.ts`:

   ```ts
   // A name of spaces only is no name: the account is created without one.
   const trimmed = name.trim() || null;
   ```

4. **Refuse it there**, before the email is checked and before anything is stored:

   ```ts
   // The contract asks for one character; a name of spaces only has none worth keeping.
   const trimmed = name.trim();
   if (trimmed === '') {
     throw new UnprocessableError({ name: 'Enter your name' });
   }
   ```

   `UnprocessableError` is the 422 with `fields` that the forms already know how to show. Import it from `../errors.ts`.
5. **Make the database refuse it too.** In `server/src/entities/User.ts`, `name` goes back to `@Column({ type: 'text' }) name!: string;`, and in `server/src/migrations/1764200000000-Init.ts` the column goes back to `"name" text NOT NULL`. Run `npm run db:reset` to rebuild your database with it. Now a route that forgets the check gets an error from PostgreSQL instead of quietly storing a nameless account.
6. **Remove the disguise.** With `name` typed as `string` again, the three `?? 'Customer'` in `server/src/views.ts` and `server/src/orders.ts` have nothing to cover: delete them (and `reviewAuthor` and `reviewView` take a `string` again).

The reference also adds a regression test, `server/src/routes/registerName.test.ts`: names of spaces, of a tab and of a line break are refused on the field and create nothing, no stored account is without a name, nobody is listed as "Customer", and a real name is kept without the spaces around it.

Then run `npm test`, repeat the `curl`, and move the card to **In QA**.

> The shop is at version 1.0 and its database is rebuilt from the first migration, which is why the column is corrected there. In a shop with data you cannot rebuild, the change would be a **new** migration, written after deciding what to do with the rows that already have no name. CW-209 is about exactly that kind of change.
