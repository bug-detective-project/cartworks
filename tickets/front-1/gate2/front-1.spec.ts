import { expect, test } from '@playwright/test';
import { fillCart, product } from '../../../support/app.ts';

test.describe('Ticket front-1: the header counts the cart as the cart page does', () => {
  test('one pot and two cups are 3 items in the header, in the drawer and on the cart page', async ({ page, request }) => {
    const [oven, cup] = [await product(request, 'enameled-dutch-oven-5-5-qt'), await product(request, 'stoneware-cup-and-saucer')];
    await fillCart(page, [
      { product: oven, quantity: 1, color: 'Persimmon' },
      { product: cup, quantity: 2, color: 'Lagoon' },
    ]);
    await page.goto('/cart');

    await expect(page.getByText('3 items', { exact: true })).toBeVisible();
    const button = page.getByRole('banner').getByRole('button', { name: /^Cart, / });
    await expect(button).toHaveAccessibleName('Cart, 3 items');
    await expect(button).toContainText('3');

    await button.click();
    await expect(page.getByRole('dialog', { name: 'Your cart' }).getByRole('heading', { level: 2 })).toContainText('3 items');
  });

  test('the header follows a quantity changed on the cart page', async ({ page, request }) => {
    const cup = await product(request, 'stoneware-cup-and-saucer');
    await fillCart(page, [{ product: cup, quantity: 2, color: 'Lagoon' }]);
    await page.goto('/cart');
    const button = page.getByRole('banner').getByRole('button', { name: /^Cart, / });
    await expect(button).toHaveAccessibleName('Cart, 2 items');

    await page.getByRole('group', { name: `Quantity of ${cup.name}` }).getByRole('button', { name: 'Increase quantity' }).click();

    await expect(page.getByText('3 items', { exact: true })).toBeVisible();
    await expect(button).toHaveAccessibleName('Cart, 3 items');
  });

  test('adding the same product twice from the shop counts two', async ({ page, request }) => {
    const cup = await product(request, 'stoneware-cup-and-saucer');
    await page.goto('/');
    const add = page.getByRole('button', { name: `Add ${cup.name} to cart` });
    await add.click();
    await add.click();

    await expect(page.getByRole('banner').getByRole('button', { name: /^Cart, / })).toHaveAccessibleName('Cart, 2 items');
  });

  test('one unit is "1 item", and an empty cart is "0 items"', async ({ page, request }) => {
    const cup = await product(request, 'stoneware-cup-and-saucer');
    await page.goto('/');
    const button = page.getByRole('banner').getByRole('button', { name: /^Cart, / });
    await expect(button).toHaveAccessibleName('Cart, 0 items');
    await page.getByRole('button', { name: `Add ${cup.name} to cart` }).click();
    await expect(button).toHaveAccessibleName('Cart, 1 item');
  });
});
