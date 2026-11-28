import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import { ACCOUNTS, signIn } from '../../../support/app.ts';

const SLUG = 'cast-iron-teapot';

/** Posts a review as a customer and opens the product page for a visitor who is not signed in. */
async function reviewed(request: APIRequestContext, page: Page, title: string, body: string) {
  await signIn(request, ACCOUNTS.maya);
  const posted = await request.post(`/api/products/${SLUG}/reviews`, { data: { rating: 5, title, body } });
  expect(posted.status(), 'posting the review').toBe(201);
  await page.goto(`/products/${SLUG}`);
  const review = page.getByRole('article').filter({ has: page.getByRole('heading', { name: title }) });
  await expect(review).toBeVisible();
  return review;
}

test.describe('Ticket front-3: a review is text, whatever the customer typed', () => {
  test('markup in a review is shown as the text that was typed and runs nothing', async ({ page, request }) => {
    const body = 'Lovely pot <img src="/no-such-image.png" onerror="window.__qaRan = true"> and <script>window.__qaRan = true</script> lid';
    const review = await reviewed(request, page, 'Markup as text', body);

    await expect(review).toContainText(body);
    await expect(review.locator('img, script, iframe')).toHaveCount(0);
    // Time for a broken image to fire its handler, if one was created.
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as { __qaRan?: boolean }).__qaRan)).toBeUndefined();
  });

  test('a link written in a review is not a link', async ({ page, request }) => {
    const review = await reviewed(request, page, 'Not a link', 'See <a href="https://example.com/win">my site</a> for more');
    await expect(review.getByRole('link')).toHaveCount(0);
    await expect(review).toContainText('<a href="https://example.com/win">my site</a>');
  });

  test('**bold** still shows in bold, with markup inside it as text', async ({ page, request }) => {
    const review = await reviewed(request, page, 'Bold stays', 'It is **heavy**, and **<b>very</b>** well made');
    await expect(review.locator('b', { hasText: /^heavy$/ })).toHaveCount(1);
    await expect(review.locator('b', { hasText: '<b>very</b>' })).toHaveCount(1);
    await expect(review).toContainText('It is heavy, and <b>very</b> well made');
  });

  test('the reviews of the sample shop look as before', async ({ page }) => {
    await page.goto('/products/enameled-dutch-oven-5-5-qt');
    const first = page.getByRole('article').filter({ hasText: 'Worth every dollar' });
    await expect(first.locator('b', { hasText: /^heavy$/ })).toHaveCount(1);
    await expect(first).toContainText('It is heavy, so two hands when it is full.');
  });
});
