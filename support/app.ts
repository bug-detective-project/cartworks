import { expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

/**
 * What every Gate 2 spec knows about the app: the sample shop of `npm run db:reset` on the QA's
 * day, Friday 2026-11-27 (CARTWORKS_TODAY), and the requests the specs share.
 */
export const TODAY = '2026-11-27';
export const PASSWORD = 'cartworks-demo';

/** The accounts of the sample shop a spec signs in with. */
export const ACCOUNTS = {
  /** A customer with four orders; she used the coupon WELCOME10 on the one of today. */
  maya: 'maya.thompson@example.com',
  /** A customer who never used a coupon. */
  jordan: 'jordan.blake@example.com',
  staff: 'priya@alderandfinch.example',
  owner: 'daniel@alderandfinch.example',
} as const;

export const ADDRESS = { name: 'Jordan Blake', street: '502 Merrimon Ave', unit: null, city: 'Asheville', state: 'NC', zip: '28804' };

export interface Product {
  id: number;
  slug: string;
  name: string;
  priceCents: number;
  stock: number;
}

/**
 * Signs in through the API. With `page.request` the page shares the session, so the next
 * `page.goto` is already signed in; with the `request` fixture only the API calls are.
 */
export async function signIn(request: APIRequestContext, email: string, password: string = PASSWORD): Promise<void> {
  const response = await request.post('/api/auth/signin', { data: { email, password } });
  expect(response.status(), `signing in as ${email}`).toBe(200);
}

/** A product of the shop as its page shows it, read from the API (never a hard-coded id or price). */
export async function product(request: APIRequestContext, slug: string): Promise<Product> {
  const response = await request.get(`/api/products/${slug}`);
  expect(response.status(), `the product ${slug}`).toBe(200);
  return (await response.json()) as Product;
}

/** Puts a cart in the browser before the app loads, as the shop itself would have saved it. */
export async function fillCart(page: Page, items: { product: Product; quantity: number; color?: string | null }[], couponCode: string | null = null): Promise<void> {
  const cart = {
    items: items.map(({ product: item, quantity, color = null }) => ({
      productId: item.id,
      slug: item.slug,
      name: item.name,
      image: `/images/${item.slug}-1.jpg`,
      color,
      unitPriceCents: item.priceCents,
      quantity,
    })),
    couponCode,
  };
  await page.addInitScript((saved) => {
    // Once per browser context: a reload must find what the shop saved meanwhile.
    if (!sessionStorage.getItem('qa.cart')) {
      localStorage.setItem('cartworks.cart.v1', JSON.stringify(saved));
      sessionStorage.setItem('qa.cart', '1');
    }
  }, cart);
}
