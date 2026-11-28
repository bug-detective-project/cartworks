# CW-208: Accounts called "Customer" that nobody named

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | Medium |
| Reporter | Leo Marchetti (Customer support) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (registration, accounts) |
| Labels | `api`, `accounts`, `validation`, `data` |
| Sprint | CW Sprint 1 |
| Created | Nov 27, 2026 13:20 |

## Description

I have eleven accounts called **Customer**. They are in the people list of the store admin, on their orders ("Customer" as the customer's name) and on their reviews, signed "Customer". Nobody typed that name.

When one of them writes to support I cannot tell who it is, and when Nora ships one of their orders she has a box with nobody's name to check it against.

I asked around. The form on the site does not let anyone leave the name empty. The accounts came from the beta of the mobile app, which is built by a partner and talks to our API directly: when a person skips the name there, the app sends a name made of one space. Our API accepts it.

Someone told me this "was already fixed" a few weeks ago. As far as I can see, what was done then is that the screens stopped showing an empty name. The accounts without a name keep being created.

## Steps to reproduce

In the VS Code terminal, with the app running:

```sh
curl -i -H 'Content-Type: application/json' -d '{"name":"   ","email":"someone@example.com","password":"long-enough-1"}' http://localhost:3001/api/auth/register
```

Then sign in as `daniel@alderandfinch.example` (password `cartworks-demo`) and open **Admin**, **People and roles**.

You can also look at what was stored:

```sh
psql "$DATABASE_URL" -c "select id, email, name from users order by id desc limit 3"
```

## Expected result

- The request is refused with **422** and a message on the field `name`. No account is created and nobody is signed in.

## Actual result

- The request answers 201 with an account whose name is "Customer". The account exists, signed in, and is listed under People and roles as "Customer".

## Acceptance criteria

- [ ] Registering with a name that has nothing but spaces (spaces, tabs, line breaks) is refused with 422 on the field `name`.
- [ ] A refused registration creates no account and starts no session: that email cannot sign in afterwards.
- [ ] A real name is stored without the spaces typed around it, as today.
- [ ] No account is shown under a name its owner did not give: nothing in the API answers "Customer" in place of a name.
- [ ] Creating an account on the site keeps working.

## Environment

- CartWorks 1.0
- With curl, or any client that talks to the API directly

## Activity

**Nora Whitfield** · Nov 27, 2026 13:45
> I searched the product for the word "Customer" to see where it comes from. It is not in the database. The row of one of these accounts has no name at all.
