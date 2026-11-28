import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ACCOUNTS, fillCart, product, signIn } from '../../../support/app.ts';

/** A ZIP code of Alaska: well formed, and the shop does not deliver there. */
const NOT_SERVED = '99501';

async function checkout(page: Page): Promise<void> {
  await signIn(page.request, ACCOUNTS.maya);
  const cup = await product(page.request, 'stoneware-cup-and-saucer');
  await fillCart(page, [{ product: cup, quantity: 2, color: 'Lagoon' }]);
  await page.goto('/checkout');
  // The default address of the customer fills the form.
  await expect(page.getByRole('textbox', { name: 'Street address' })).not.toHaveValue('');
}

test.describe('Ticket front-5: what the server refuses shows on the field it refused', () => {
  test('a ZIP code the shop does not deliver to shows the server\'s reason on the ZIP field', async ({ page }) => {
    await checkout(page);
    const zip = page.getByRole('textbox', { name: 'ZIP code' });
    await zip.fill(NOT_SERVED);
    const refused = page.waitForResponse((response) => response.url().endsWith('/api/orders') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Place order' }).click();
    const answer = await refused;
    expect(answer.status()).toBe(422);
    const reason = ((await answer.json()) as { fields: { zip: string } }).fields.zip;
    expect(reason, 'the server names the field zip').toBeTruthy();

    await expect(page.getByText(reason).first()).toBeVisible();
    await expect(zip).toHaveAccessibleDescription(reason);
    await expect(zip).toHaveAttribute('aria-invalid', 'true');
    // The customer is still at the checkout, with what was typed.
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(zip).toHaveValue(NOT_SERVED);
  });

  test('correcting the ZIP code places the order', async ({ page }) => {
    await checkout(page);
    const zip = page.getByRole('textbox', { name: 'ZIP code' });
    const served = await zip.inputValue();
    await zip.fill(NOT_SERVED);
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(zip).toHaveAttribute('aria-invalid', 'true');

    await zip.fill(served);
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page).toHaveURL(/\/orders\/\d+$/);
    await expect(page.getByText(/Your order is confirmed/)).toBeVisible();
  });

  test('the order goes to the server with the address as the contract names it', async ({ page }) => {
    await checkout(page);
    const sent = page.waitForRequest((request) => request.url().endsWith('/api/orders') && request.method() === 'POST');
    await page.getByRole('button', { name: 'Place order' }).click();
    const { address } = (await sent).postDataJSON() as { address: Record<string, unknown> };
    expect(Object.keys(address).sort()).toEqual(['city', 'name', 'state', 'street', 'unit', 'zip']);
  });
});
