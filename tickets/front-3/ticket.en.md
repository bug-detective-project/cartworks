# CW-103: HTML typed in a review runs on the product page

| Field | Value |
| --- | --- |
| Project | CartWorks (CW) |
| Issue type | Bug |
| Status | To Do |
| Priority | Highest |
| Reporter | Daniel Reyes (Owner) |
| Track | Front-end |
| Affects version | 1.0 |
| Component | Client (product page, reviews) |
| Labels | `reviews`, `security`, `product-page` |
| Sprint | CW Sprint 1 |
| Created | Nov 25, 2026 08:10 |

## Description

Someone posted a review on the cast iron teapot last night with a piece of HTML in it. On the product page, where the text of the review should be, there is a broken image icon, and the words between the angle brackets are gone.

I asked a friend who works with this. She said that if an image tag gets onto the page, so does whatever code is written on it, and that code would run in the browser of **every customer who opens that product**, signed in or not. She showed me with a harmless line that opened a pop-up. I removed that review by hand.

Reviews are plain text. The only formatting we ever promised customers is **bold**, written with two asterisks on each side. Everything else must show exactly as it was typed.

## Steps to reproduce

1. Sign in as `maya.thompson@example.com` (password `cartworks-demo`) and open **Cast Iron Teapot**.
2. Write a review with this text and post it:

   ```text
   Lovely pot <img src="/no-such-image.png" onerror="alert('this ran')"> and lid
   ```

3. Look at the review on the page.

Or post it from the VS Code terminal, signed in with a cookie jar, and reload the page:

```sh
curl -c jar -H 'Content-Type: application/json' -d '{"email":"maya.thompson@example.com","password":"cartworks-demo"}' http://localhost:3001/api/auth/signin
curl -b jar -H 'Content-Type: application/json' -d '{"rating":5,"title":"Test","body":"Lovely pot <img src=x onerror=\"alert(1)\"> and lid"}' http://localhost:3001/api/products/cast-iron-teapot/reviews
```

## Expected result

- The review shows the text exactly as typed, angle brackets included.
- No image, no pop-up, nothing runs.
- `**heavy**` in a review still shows as **heavy**.

## Actual result

- A pop-up opens with "this ran", for everyone who opens the product.
- The review shows "Lovely pot  and lid" with a broken image.

## Acceptance criteria

- [ ] Whatever markup a review contains (`<img>`, `<script>`, `<a>`, `<iframe>`, event handlers) is shown as text and creates no element on the page.
- [ ] No code written in a review runs in the browser of who reads it.
- [ ] `**text**` still shows in bold, and markup inside the asterisks is text too.
- [ ] The reviews already in the shop look the same as before.
- [ ] The server keeps storing the review as it was written.

## Environment

- CartWorks 1.0
- Any browser

## Activity

**Leo Marchetti** · Nov 25, 2026 08:45
> For context: bold came in two months ago because customers kept writing in capitals to stress a word. The reviews with bold that are already in the shop have to keep working.
