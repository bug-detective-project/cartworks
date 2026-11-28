# Solution: Copy the three fields, not the request

**Root cause.** `PATCH /api/me` checked the three fields the profile page sends and then copied the whole body onto the account: `Object.assign(user, changes)`. The API accepts fields its contract does not name, so a request with `"role": "owner"` put that value on the account like any other, and `users.save` wrote it. This is called mass assignment: the client decides which columns are written.

## Step by step

1. **Reproduce it** with the three `curl` commands of the ticket: the profile comes back as owner and the admin opens.
2. **Read the route** in `server/src/routes/me.ts`. `changes` is `req.body`, typed as `{ name?, email?, phone? }`. The type describes what the code expects; it does not remove what the client really sent.
3. **Read only what may change**, and assign field by field:

   ```ts
   router.patch('/me', async (req, res) => {
     const user = currentUser(res);
     // Only these three may be changed here. The body is never copied onto the account: its role,
     // its id and its password hash are not the customer's to send.
     const { name, email, phone } = req.body as { name?: string; email?: string; phone?: string | null };
     if (name !== undefined) {
       const trimmed = name.trim();
       if (trimmed === '') {
         throw new UnprocessableError({ name: 'Enter your name' });
       }
       user.name = trimmed;
     }
     if (email !== undefined) {
       const address = email.trim().toLowerCase();
       if (await users.existsBy({ email: address, id: Not(user.id) })) {
         throw new ConflictError(FIELDS_MESSAGE, { email: 'An account with this email already exists' });
       }
       user.email = address;
     }
     if (phone !== undefined) {
       user.phone = phone?.trim() || null;
     }
     res.json(userView(await users.save(user)));
   });
   ```

   Nothing iterates over the body any more. A field that is not one of the three is never looked at.
4. **Check the other side.** Roles still change through `PUT /api/admin/users/:id/role`, which only the owner may call.

The reference also adds a regression test, `server/src/routes/profileRole.test.ts`: a role in the request changes nothing and the admin stays closed, an id and a password hash are not taken either, and name, e-mail and phone still change.

Then run `npm test`, repeat the `curl` commands, and move the card to **In QA**. If you promoted an account while testing, `npm run db:reset` puts the sample shop back.
