# Code review: CW-103, the page trusted what a stranger typed

A feature for one harmless tag opened the door to every tag. Here is the reference approach, so you can compare it with yours.

## Why the bug happened

- React protects you by default: a string in JSX is written as text, so `<img>` shows as five characters.
- `dangerouslySetInnerHTML` turns that protection off, on purpose. It was used to let `<b>` through, and it let everything through.
- The content came from any customer and was shown to every visitor: the worst combination. A script there can read what the page shows, act as the signed-in customer, or send them somewhere else.
- The linter warned about that line. The warning was silenced instead of answered.

## Why the reference fix is right

- No HTML string is ever built from the customer's text, so there is nothing to escape and nothing to forget.
- Bold is still supported, as React elements made by our own code. The only tag that can appear is the one we write.
- The server did not change: it stores what was written. Text is made safe where it is shown, for the place where it is shown.

## Compare with your fix

- Did you remove `<script>` or `on…=` with a regular expression and keep `dangerouslySetInnerHTML`? Lists of bad things are never complete: `<svg onload>`, `<iframe srcdoc>`, `javascript:` links, odd capitalization. Allow what you know instead of forbidding what you remember.
- Did you escape `<` and `>` and then inject the string? It works if every character that matters is escaped, every time, forever. Not building HTML is simpler to keep right.
- Did you clean the text on the server when the review is posted? Reviews already stored stay dangerous, and the same text may be shown one day somewhere that needs different rules (an e-mail, a CSV file).
- Did you drop bold to be safe? The page is safe, and the reviews in the shop that use it now show asterisks.
- Did you add a sanitizing library? It can be a fine answer when rich text is really needed. Here one tag is needed, and twelve lines do it with nothing new to keep up to date.
