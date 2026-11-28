# CW-211: Two answers of the API are not what the contract says

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | High |
| Reporter | Daniel Reyes (Owner) |
| Track | Back-end |
| Affects version | 1.0 |
| Component | API (contract) |
| Labels | `api`, `contract`, `openapi`, `mobile-app` |
| Sprint | CW Sprint 1 |
| Created | Nov 27, 2026 15:05 |

## Description

I am forwarding what the partner who builds our mobile app sent me. Their code is generated from our contract (`server/openapi.yaml`), so when an answer is not what the contract describes, their app breaks.

> **1. The numbers of the day.** `GET /api/admin/summary` should give `salesTodayCents` as a whole number of cents, like every amount of your API. We receive a text, in dollars: `"252.94"`. Our app refuses the answer.
>
> **2. Changing the password.** `PUT /api/me/password` with a wrong current password should answer 422 with the problem on `currentPassword`. We receive **200** with `{"changed": false, "reason": "..."}`. The contract knows no 200 for this request, and our app reads any 2xx as "changed".

I checked our own site, and both show there too:

- The store admin says **Sales today: $2.53**, with two orders of today that add up to $252.94.
- On the account page I typed a wrong current password, and the page said **"Your password was changed."** It was not: the old one still works.

The contract is what we promised to everyone who writes against the API. The server has to keep it.

## Steps to reproduce

In the VS Code terminal, with the app running:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"nora@alderandfinch.example","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar http://localhost:3001/api/admin/summary
curl -i -b jar -X PUT -H 'Content-Type: application/json' -d '{"currentPassword":"not-this-one","newPassword":"a-brand-new-password"}' http://localhost:3001/api/me/password
```

On the site: **Admin** shows the numbers of the day at the top; **Profile and addresses** has the **Password** form.

## Expected result

- The summary answers `"salesTodayCents": 25294`.
- The wrong current password answers **422** with `{"error": "Check the highlighted fields", "fields": {"currentPassword": "This is not your current password"}}`, and the password does not change.

## Actual result

- The summary answers `"salesTodayCents": "252.94"`.
- The wrong current password answers 200 with `{"changed": false, "reason": "This is not your current password"}`.

## Acceptance criteria

- [ ] `GET /api/admin/summary` answers as the contract's `AdminSummary`: `salesTodayCents` is a whole number of cents, the total of today's orders that were not canceled.
- [ ] The store admin shows that total under **Sales today**.
- [ ] `PUT /api/me/password` with a wrong current password answers 422 with the problem on the field `currentPassword`, as the contract's error answer; the password stays as it was.
- [ ] The account page shows the problem on the field and does not say the password was changed.
- [ ] With the right current password the answer is still 204 with no body, and the new password works.
- [ ] The contract does not change: `server/openapi.yaml` stays as it is.

## Environment

- CartWorks 1.0
- Any browser; also with curl, and the partner's mobile app

## Activity

**Nora Whitfield** · Nov 27, 2026 15:30
> I noticed the $2.53 this morning and thought the day was slow.
