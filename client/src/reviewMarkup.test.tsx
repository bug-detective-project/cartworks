import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Review } from './api/types.ts';
import { REVIEWS, SHOP_ROUTES } from './test/mockApi.ts';
import { renderApp } from './test/renderApp.tsx';

const PAGE = '/products/enameled-dutch-oven-5-5-qt';
const review = (id: number, body: string): Review => ({ ...REVIEWS[1]!, id, title: `Review ${id}`, body });
/** The product page with these reviews, as the API would list them. */
async function pageWith(...bodies: string[]) {
  const view = await renderApp(PAGE, { routes: { ...SHOP_ROUTES, [`GET /api${PAGE}/reviews`]: bodies.map((body, index) => review(index + 1, body)) } });
  return { ...view, reviews: await screen.findAllByRole('article') };
}

describe('the text of a review on the product page', () => {
  it('shows markup as the text the customer typed, and creates no element from it', async () => {
    const { container, reviews } = await pageWith('Nice <img src=x onerror=alert(1)> pot', 'Great <script>window.hacked = true</script> value <a href="https://example.com">here</a>');
    expect(reviews[0]).toHaveTextContent('Nice <img src=x onerror=alert(1)> pot');
    expect(reviews[1]).toHaveTextContent('Great <script>window.hacked = true</script> value <a href="https://example.com">here</a>');
    expect(container.querySelector('article img, article script, article a')).toBeNull();
    expect((window as { hacked?: boolean }).hacked).toBeUndefined();
  });

  it('still shows **bold** in bold', async () => {
    const { reviews } = await pageWith('It is **heavy**, so two hands.');
    expect(within(reviews[0]!).getByText('heavy').tagName).toBe('B');
    expect(reviews[0]).toHaveTextContent('It is heavy, so two hands.');
  });

  it('keeps markup inside the bold as text too', async () => {
    const { container, reviews } = await pageWith('**<img src=x onerror=alert(1)>** inside');
    expect(within(reviews[0]!).getByText('<img src=x onerror=alert(1)>').tagName).toBe('B');
    expect(container.querySelector('article img')).toBeNull();
  });

  it('leaves a lone ** as it is', async () => {
    const { reviews } = await pageWith('2 ** 3 is 8');
    const text = within(reviews[0]!).getByText('2 ** 3 is 8');
    expect(text.querySelector('b')).toBeNull();
  });
});
