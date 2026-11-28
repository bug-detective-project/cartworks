import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { product } from '../../../support/app.ts';

const cartButton = (page: Page) => page.getByRole('banner').getByRole('button', { name: /^Cart, / });
/** The lines of the cart page: the items of its list, each under the name of its product. */
const lines = (page: Page) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2 }) });

test.describe('Ticket front-2: two tabs of the shop share one cart', () => {
  test('what one tab adds is not lost when the other tab adds something else', async ({ context, request }) => {
    const [oven, cup] = [await product(request, 'enameled-dutch-oven-5-5-qt'), await product(request, 'stoneware-cup-and-saucer')];
    const [first, second] = [await context.newPage(), await context.newPage()];
    await first.goto('/');
    await second.goto('/');

    await first.getByRole('button', { name: `Add ${oven.name} to cart` }).click();
    await expect(cartButton(first)).toHaveAccessibleName('Cart, 1 item');
    // The second tab was open the whole time and is not reloaded: it follows the first by itself.
    await expect(cartButton(second)).toHaveAccessibleName('Cart, 1 item');
    await second.getByRole('button', { name: `Add ${cup.name} to cart` }).click();

    const third = await context.newPage();
    await third.goto('/cart');
    await expect(lines(third)).toHaveCount(2);
    await expect(lines(third).filter({ hasText: oven.name })).toHaveCount(1);
    await expect(lines(third).filter({ hasText: cup.name })).toHaveCount(1);
  });

  test('a tab shows what another tab added, without a reload', async ({ context, request }) => {
    const oven = await product(request, 'enameled-dutch-oven-5-5-qt');
    const [first, second] = [await context.newPage(), await context.newPage()];
    await first.goto('/');
    await second.goto('/cart');
    await expect(second.getByText('Your cart is empty')).toBeVisible();

    await first.getByRole('button', { name: `Add ${oven.name} to cart` }).click();

    await expect(cartButton(second)).toHaveAccessibleName('Cart, 1 item');
    await expect(lines(second).filter({ hasText: oven.name })).toHaveCount(1);
  });

  test('a tab follows another tab that removed an item', async ({ context, request }) => {
    const cup = await product(request, 'stoneware-cup-and-saucer');
    const [first, second] = [await context.newPage(), await context.newPage()];
    await first.goto('/');
    await first.getByRole('button', { name: `Add ${cup.name} to cart` }).click();
    await second.goto('/cart');
    await expect(lines(second)).toHaveCount(1);

    await first.goto('/cart');
    await first.getByRole('button', { name: 'Remove' }).click();
    await first.getByRole('alertdialog').getByRole('button', { name: 'Remove item' }).click();

    await expect(second.getByText('Your cart is empty')).toBeVisible();
    await expect(cartButton(second)).toHaveAccessibleName('Cart, 0 items');
  });

  test('one tab alone still keeps its cart across a reload', async ({ page, request }) => {
    const cup = await product(request, 'stoneware-cup-and-saucer');
    await page.goto('/');
    await page.getByRole('button', { name: `Add ${cup.name} to cart` }).click();
    await page.reload();
    await expect(cartButton(page)).toHaveAccessibleName('Cart, 1 item');
  });
});
