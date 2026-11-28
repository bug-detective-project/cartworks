import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { ACCOUNTS, fillCart, product, signIn } from '../../../support/app.ts';

/** The coupon field of one screen: apply a code, read the refusal, remove the coupon. */
const field = (within: Locator) => ({
  input: within.getByRole('textbox', { name: 'Coupon code' }),
  apply: within.getByRole('button', { name: 'Apply' }),
  remove: within.getByRole('button', { name: 'Remove coupon' }),
  refusal: within.getByRole('alert'),
});

async function cartOfCups(page: Page): Promise<void> {
  const cup = await product(page.request, 'stoneware-cup-and-saucer');
  await fillCart(page, [{ product: cup, quantity: 2, color: 'Lagoon' }]);
}

/** The same three things on any screen that shows the coupon. */
async function couponWorks(scope: Locator): Promise<void> {
  const coupon = field(scope);
  await coupon.input.fill('nope');
  await coupon.apply.click();
  await expect(coupon.refusal).toHaveText('This coupon does not exist.');
  await expect(coupon.input).toHaveAccessibleDescription('This coupon does not exist.');

  await coupon.input.fill(' welcome10 ');
  await coupon.apply.click();
  await expect(scope.getByText(/WELCOME10/).first()).toBeVisible();
  await expect(coupon.input).toHaveCount(0);

  await coupon.remove.click();
  await expect(coupon.input).toBeVisible();
  await expect(coupon.input).toHaveValue('');
}

test.describe('Ticket front-6: the behavior of the coupon did not change', () => {
  test('the cart page applies a code, shows why one is refused and removes it', async ({ page }) => {
    await cartOfCups(page);
    await page.goto('/cart');
    await couponWorks(page.getByRole('complementary', { name: 'Order summary' }));
  });

  test('the cart drawer does the same', async ({ page }) => {
    await cartOfCups(page);
    await page.goto('/');
    await page.getByRole('banner').getByRole('button', { name: /^Cart, / }).click();
    await couponWorks(page.getByRole('dialog', { name: 'Your cart' }));
  });

  test('the checkout does the same', async ({ page }) => {
    await signIn(page.request, ACCOUNTS.jordan);
    await cartOfCups(page);
    await page.goto('/checkout');
    await couponWorks(page.getByRole('complementary', { name: 'Order summary' }));
  });

  test('a code applied on one screen is the coupon of the others, with its discount in the totals', async ({ page }) => {
    await cartOfCups(page);
    await page.goto('/');
    await page.getByRole('banner').getByRole('button', { name: /^Cart, / }).click();
    const drawer = field(page.getByRole('dialog', { name: 'Your cart' }));
    await drawer.input.fill('WELCOME10');
    await drawer.apply.click();
    await expect(drawer.remove).toBeVisible();

    await page.goto('/cart');
    const summary = page.getByRole('complementary', { name: 'Order summary' });
    await expect(summary.getByText('WELCOME10 · 10% off')).toBeVisible();
    await expect(summary.getByText('Discount (WELCOME10)')).toBeVisible();
  });
});

/** Every source file of the client that is not a test, relative to client/src. */
function sources(dir: string, root = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return sources(path, root);
    }
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec)\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [relative(root, path).split(sep).join('/')] : [];
  });
}

test.describe('Ticket front-6: the logic of the coupon lives in one hook', () => {
  // A refactoring has no behavior to show: this is the one check that reads the code, for exactly
  // what the ticket's acceptance criteria state.
  const src = join(process.env.QA_APP_DIR ?? '', 'client', 'src');

  test('client/src/hooks/useCoupon.ts exists and exports the hook useCoupon', () => {
    const file = join(src, 'hooks', 'useCoupon.ts');
    expect(existsSync(file), 'client/src/hooks/useCoupon.ts').toBe(true);
    expect(readFileSync(file, 'utf8')).toMatch(/export\s+(?:function|const)\s+useCoupon\b|export\s*\{[^}]*\buseCoupon\b[^}]*\}/);
  });

  test('only that hook asks the server to check a coupon', () => {
    const callers = sources(src)
      .filter((file) => !file.startsWith('api/'))
      .filter((file) => /\bvalidateCoupon\s*\(/.test(readFileSync(join(src, file), 'utf8')));
    expect(callers.filter((file) => file !== 'hooks/useCoupon.ts')).toEqual([]);
  });
});
