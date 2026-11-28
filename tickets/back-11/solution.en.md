# Solution: Answer what the contract promised

**Root cause.** Two routes were changed with one screen in mind and without looking at the contract (`server/openapi.yaml`). The summary of the day formatted the sales as text in dollars, where the contract says `Cents`, a whole number. The password route answered a wrong current password with 200 and a body of its own, where the contract says 422 with `fields`. Every client written against the contract then misread them: the store admin formatted "252.94" as if it were cents ($2.53), and the account page took the 200 for success.

## Step by step

1. **Read the contract first.** In `server/openapi.yaml`, `adminSummary` answers `AdminSummary`, whose `salesTodayCents` is `Cents` (`type: integer`). `changePassword` has three answers: 204, 401 and 422.
2. **Compare with the server**, using the `curl` commands of the ticket: `"salesTodayCents":"252.94"`, and `HTTP/1.1 200 OK` with `{"changed":false,…}`.
3. **Fix the summary** in `server/src/routes/admin.ts`:

   ```ts
   res.json({
     salesTodayCents: Number(sales?.total ?? 0),
   ```

   The database already adds whole cents. Nothing is divided, rounded or formatted on the server: the client's `formatMoney` does that, from cents.
4. **Fix the refusal** in `server/src/routes/me.ts`:

   ```ts
   if (!(await verifyPassword(currentPassword, user.passwordHash))) {
     throw new UnprocessableError({ currentPassword: 'This is not your current password' });
   }
   ```

   `UnprocessableError` is already imported there. The error handler of the app sends it as 422 with `{ error, fields }`, the one error shape of the contract, and the password form shows `fields.currentPassword` under its field without any change in the client.
5. **Check the screens:** Admin shows **Sales today $252.94**; the account page marks the current password and no longer says it was changed.

The reference also adds a regression test, `server/src/routes/contractAnswers.test.ts`, which checks the two answers against the contract itself (`expectContract`): the sales in whole cents and equal to the orders of the day, the 422 on the field with the password unchanged, and the 204 with no body when the password does change.

Then run `npm test`, repeat the `curl` commands, and move the card to **In QA**.
