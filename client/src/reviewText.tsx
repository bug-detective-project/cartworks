import type { ReactNode } from 'react';

/**
 * The text of a review as the page shows it. A customer writes plain text; the only thing the shop
 * reads in it is **bold**. Everything else, markup included, is text: it is given to React as
 * text nodes and never as HTML, so a review can never run a script on the page of whoever reads it.
 */
export function reviewText(body: string): ReactNode[] {
  return body.split(/(\*\*[^*]+\*\*)/).map((part, index) => (part.length > 4 && part.startsWith('**') && part.endsWith('**') ? <b key={index}>{part.slice(2, -2)}</b> : part));
}
