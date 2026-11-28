# CW-204: A customer account got into the store admin by itself

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | Highest |
| Reporter | Daniel Reyes (Owner) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (account) |
| Labels | `api`, `account`, `roles`, `security` |
| Sprint | CW Sprint 1 |
| Created | Nov 26, 2026 13:40 |

## Description

Yesterday I opened **People and roles** in the store admin and found a customer listed as **Owner**. I am the only owner, and only the owner can change roles: I did not do it and Nora cannot.

I set the account back to Customer and wrote to the person. He answered, a little embarrassed: he is a developer, he was curious, and he "added a field to the request the profile page sends". That was all it took. He says he changed nothing in the shop, and the orders match, but for a few hours a stranger could change prices, cancel orders and read every customer's data.

The profile page lets a customer change three things: name, e-mail and phone. Nothing else about an account is the customer's to change.

## Steps to reproduce

In the VS Code terminal, with the app running:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"jordan.blake@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -X PATCH -H 'Content-Type: application/json' -d '{"name":"Jordan Blake","role":"owner"}' http://localhost:3001/api/me
curl -b jar http://localhost:3001/api/admin/users
```

Then reload the shop signed in as `jordan.blake@example.com`: the **Admin** link is in the header.

## Expected result

- The second request answers the profile with `"role": "customer"`.
- The third request answers **403**: Jordan is a customer.

## Actual result

- The profile comes back with `"role": "owner"`, and the list of every account of the shop is returned.

## Acceptance criteria

- [ ] `PATCH /api/me` changes only the name, the e-mail and the phone of the account that is signed in.
- [ ] A `role` in the request is ignored: the account keeps the role it had, and the store admin stays closed to a customer.
- [ ] No other field of the account can be changed this way: not its id, not its password hash, not the day it joined.
- [ ] Changing name, e-mail and phone keeps working, with the same checks as today (a name of spaces only is refused; an e-mail another account has is refused).
- [ ] The owner still changes roles in **People and roles**.

## Environment

- CartWorks 1.0
- Any browser; also with curl

## Activity

**Nora Whitfield** · Nov 26, 2026 14:10
> For what it is worth, the contract of the API lists only name, e-mail and phone for that request. The server lets fields it does not know pass, so older apps do not break when we add one. Passing is one thing; using them is another.
