# Solution: Give React text, not HTML

**Root cause.** To support `**bold**`, the product page turned the review into an HTML string (`withBold` replaced the asterisks with `<b>` tags) and injected it with `dangerouslySetInnerHTML`. Everything else in that string was injected too: an `<img onerror="…">` typed by a customer became a real image whose handler ran in every reader's browser. This is stored cross-site scripting (XSS).

## Step by step

1. **Reproduce it** with the review of the ticket: the pop-up opens.
2. **Check the data.** `GET /api/products/cast-iron-teapot/reviews` returns the body exactly as typed. The server is right to store text as text; the problem is how the page shows it.
3. **Find the injection.** In `ProductPage.tsx`, the review's paragraph uses `dangerouslySetInnerHTML={{ __html: withBold(review.body) }}`.
4. **Build elements instead of HTML.** A small function turns the text into what React can render safely:

   ```tsx
   // client/src/reviewText.tsx
   import type { ReactNode } from 'react';

   export function reviewText(body: string): ReactNode[] {
     return body
       .split(/(\*\*[^*]+\*\*)/)
       .map((part, index) => (part.length > 4 && part.startsWith('**') && part.endsWith('**') ? <b key={index}>{part.slice(2, -2)}</b> : part));
   }
   ```

   The capturing group in `split` keeps the bold parts in the list. Each piece is either a string or a `<b>` whose child is a string, and React always writes strings as text.
5. **Use it** in the page and delete `withBold` and the lint comment:

   ```tsx
   <p className={styles.text}>{reviewText(review.body)}</p>
   ```

The reference also adds a regression test, `client/src/reviewMarkup.test.tsx`: markup shows as typed and creates no element, bold still works, markup inside bold is text, and a lone `**` is left alone.

Then run `npm test`, post the review of the ticket again, and move the card to **In QA**.
