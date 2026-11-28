import { vi } from 'vitest';
import type { CartItem } from '../store/cartSlice.ts';
import type { Address, AdminProduct, AdminSummary, Category, Coupon, Order, Product, ProductSummary, Quote, Review, User } from '../api/types.ts';

/** The day every client test calls today: the Friday of the mocks. */
export const TODAY = '2026-11-27';

export interface MockRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
}

/** What a mocked route answers: a body (sent as 200), or a function that gives a body or a whole Response. */
export type MockRoute = unknown | ((request: MockRequest) => unknown);

export function json(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** An answer of the API that is not a success, as the server writes it. */
export const refusal = (status: number, error: string, fields?: Record<string, string>) => json({ error, ...(fields && { fields }) }, status);

export const MAYA: User = { id: 3, email: 'maya.thompson@example.com', name: 'Maya Thompson', phone: '(828) 555-0142', role: 'customer', joinedOn: '2025-06-22' };
export const NORA: User = { id: 2, email: 'nora@alderandfinch.example', name: 'Nora Whitfield', phone: null, role: 'staff', joinedOn: '2025-01-15' };
export const DANIEL: User = { id: 1, email: 'daniel@alderandfinch.example', name: 'Daniel Reyes', phone: null, role: 'owner', joinedOn: '2024-03-04' };

export const CATEGORIES: Category[] = [
  { id: 1, name: 'Cookware', slug: 'cookware' },
  { id: 2, name: 'Tableware', slug: 'tableware' },
  { id: 3, name: 'Coffee & Tea', slug: 'coffee-and-tea' },
  { id: 4, name: 'Home', slug: 'home' },
];

/** The cart of the mocks: a Dutch oven, two cups and a pair of candles. */
export const CART: CartItem[] = [
  { productId: 1, slug: 'enameled-dutch-oven-5-5-qt', name: 'Enameled Dutch Oven, 5.5 qt', image: '/images/enameled-dutch-oven-5-5-qt-1.jpg', color: 'Persimmon', unitPriceCents: 12900, quantity: 1 },
  { productId: 7, slug: 'stoneware-cup-and-saucer', name: 'Stoneware Cup & Saucer', image: '/images/stoneware-cup-and-saucer-1.jpg', color: 'Lagoon', unitPriceCents: 2200, quantity: 2 },
  { productId: 20, slug: 'beeswax-taper-candles', name: 'Beeswax Taper Candles, pair', image: '/images/beeswax-taper-candles-1.jpg', color: null, unitPriceCents: 1800, quantity: 1 },
];

/**
 * Replaces fetch with the routes given, keyed "METHOD /path" (the query is left out of the key; a
 * key may end in * to match what follows). A request to anything else gets 404, as the server gives.
 * Every request is recorded in `calls`.
 */
export function mockApi(routes: Record<string, MockRoute> = {}) {
  const calls: MockRequest[] = [];
  const find = (key: string): MockRoute | undefined => {
    if (key in routes) {
      return routes[key];
    }
    const pattern = Object.keys(routes).find((candidate) => candidate.endsWith('*') && key.startsWith(candidate.slice(0, -1)));
    return pattern === undefined ? undefined : routes[pattern];
  };
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input), 'http://localhost');
    const request: MockRequest = {
      method: (init?.method ?? 'GET').toUpperCase(),
      path: url.pathname,
      query: url.searchParams,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    calls.push(request);
    const route = find(`${request.method} ${request.path}`);
    if (route === undefined) {
      return refusal(404, 'Not found');
    }
    const answer = typeof route === 'function' ? await (route as (request: MockRequest) => unknown)(request) : route;
    return answer instanceof Response ? answer : json(answer);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { calls, sent: (key: string) => calls.filter((call) => `${call.method} ${call.path}` === key) };
}

const summary = (
  id: number,
  slug: string,
  name: string,
  category: string,
  priceCents: number,
  extra: Partial<ProductSummary> = {},
): ProductSummary => ({
  id,
  slug,
  name,
  category,
  priceCents,
  compareAtCents: null,
  stock: 20,
  image: `/images/${slug}-1.jpg`,
  badge: null,
  colors: [],
  ratingAverage: 4.5,
  ratingCount: 2,
  ...extra,
});

/** A few products of the shop, in the featured order. */
export const PRODUCTS: ProductSummary[] = [
  summary(1, 'enameled-dutch-oven-5-5-qt', 'Enameled Dutch Oven, 5.5 qt', 'cookware', 12900, { badge: 'Best seller', colors: ['Persimmon', 'Juniper', 'Oat'], ratingAverage: 4.7, ratingCount: 3, stock: 24 }),
  summary(2, 'cast-iron-skillet-10-in', 'Cast Iron Skillet, 10 in', 'cookware', 4800, { ratingAverage: 4.9 }),
  summary(7, 'stoneware-cup-and-saucer', 'Stoneware Cup & Saucer', 'tableware', 2200, { colors: ['Lagoon', 'Sand'], stock: 48, ratingAverage: 4.8 }),
  summary(9, 'acacia-salad-bowl-set', 'Acacia Salad Bowl Set', 'tableware', 7200, { compareAtCents: 8500, badge: 'Sale', ratingAverage: 3.4 }),
  summary(13, 'french-press-34-oz', 'French Press, 34 oz', 'coffee-and-tea', 3950, { stock: 3, ratingAverage: 4.4 }),
  summary(20, 'beeswax-taper-candles', 'Beeswax Taper Candles, pair', 'home', 1800, { stock: 0, ratingAverage: null, ratingCount: 0 }),
];

export const DUTCH_OVEN: Product = {
  ...PRODUCTS[0]!,
  description: 'Enameled cast iron that goes from stove to oven to table.',
  images: [1, 2, 3].map((photo) => `/images/enameled-dutch-oven-5-5-qt-${photo}.jpg`),
};

export const REVIEWS: Review[] = [
  { id: 1, author: 'Hannah L.', rating: 5, title: 'Worth every dollar', body: 'The lid fits tight. It is **heavy**, so two hands when it is full.', verifiedBuyer: true, postedOn: '2026-11-18' },
  { id: 2, author: 'Marcus O.', rating: 4, title: 'Great pot, color slightly darker than the photo', body: 'Bakes sourdough beautifully.', verifiedBuyer: false, postedOn: '2026-11-09' },
  { id: 3, author: 'Sofia P.', rating: 5, title: 'Replaced three pans', body: 'Soup, bread, roast chicken.', verifiedBuyer: false, postedOn: '2026-10-30' },
];

/** The catalog as the server lists it: by department, by words of the name, in the order asked. */
export function listProducts(request: MockRequest) {
  const category = request.query.get('category') ?? '';
  const words = (request.query.get('q') ?? '').toLowerCase();
  const sort = request.query.get('sort') ?? 'featured';
  const number = (name: string) => (request.query.has(name) ? Number(request.query.get(name)) : undefined);
  const [minPrice, maxPrice, minRating] = [number('minPriceCents'), number('maxPriceCents'), number('minRating')];
  const items = PRODUCTS.filter(
    (product) =>
      (!category || product.category === category)
      && product.name.toLowerCase().includes(words)
      && (minPrice === undefined || product.priceCents >= minPrice)
      && (maxPrice === undefined || product.priceCents <= maxPrice)
      && (minRating === undefined || (product.ratingAverage !== null && product.ratingAverage >= minRating)),
  );
  const by: Record<string, (a: ProductSummary, b: ProductSummary) => number> = {
    featured: () => 0,
    price_asc: (a, b) => a.priceCents - b.priceCents,
    price_desc: (a, b) => b.priceCents - a.priceCents,
    top_rated: (a, b) => (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0),
  };
  return { items: [...items].sort(by[sort]) };
}

const COUPONS: Record<string, { description: string; discount: (subtotal: number) => number }> = {
  WELCOME10: { description: '10% off', discount: (subtotal) => Math.floor((subtotal * 10 + 50) / 100) },
  COZY15: { description: '$15.00 off', discount: (subtotal) => Math.min(1500, subtotal) },
};

/** What the server answers to a quote, with the shop's rules: 7% tax, $6.95 of shipping below $75, four payments. */
export function quoteOf(items: { productId: number; quantity: number; color?: string | null }[], couponCode?: string | null): Quote {
  const lines = items.map((item) => {
    const product = PRODUCTS.find((candidate) => candidate.id === item.productId)!;
    return {
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.image,
      color: item.color ?? null,
      unitPriceCents: product.priceCents,
      quantity: item.quantity,
      lineTotalCents: product.priceCents * item.quantity,
      // There is always enough for the cart being quoted (the candles of the sample cart are the
      // sold out product of the shop window): a test about stock answers with a quote of its own.
      stock: Math.max(product.stock, item.quantity),
    };
  });
  const subtotalCents = lines.reduce((sum, line) => sum + line.lineTotalCents, 0);
  const coupon = couponCode ? COUPONS[couponCode.toUpperCase()] : undefined;
  const discountCents = coupon ? coupon.discount(subtotalCents) : 0;
  const base = subtotalCents - discountCents;
  const shippingCents = lines.length === 0 || base >= 7500 ? 0 : 695;
  const taxCents = Math.floor((base * 7 + 50) / 100);
  const totalCents = base + shippingCents + taxCents;
  const each = Math.floor(totalCents / 4);
  return {
    lines,
    coupon: coupon ? { code: couponCode!.toUpperCase(), description: coupon.description } : null,
    subtotalCents,
    discountCents,
    shippingCents,
    taxCents,
    totalCents,
    installments: ['2026-11-27', '2026-12-11', '2026-12-25', '2027-01-08'].map((dueOn, index) => ({
      sequence: index + 1,
      dueOn,
      amountCents: index === 0 ? totalCents - each * 3 : each,
      paidOn: null,
    })),
  };
}

type CartBody = { items: { productId: number; quantity: number }[]; couponCode?: string | null; code?: string };

/** The routes the shop screens use, answering like the server. A test overrides the ones it is about. */
export const SHOP_ROUTES: Record<string, MockRoute> = {
  'GET /api/products': listProducts,
  'GET /api/products/enameled-dutch-oven-5-5-qt': DUTCH_OVEN,
  'GET /api/products/enameled-dutch-oven-5-5-qt/reviews': REVIEWS,
  'POST /api/cart/quote': (request: MockRequest) => {
    const body = request.body as CartBody;
    return quoteOf(body.items, body.couponCode);
  },
  'POST /api/coupons/validate': (request: MockRequest) => {
    const body = request.body as CartBody;
    const code = (body.code ?? '').trim().toUpperCase();
    const coupon = COUPONS[code];
    if (!coupon) {
      return refusal(422, 'Check the highlighted fields', { code: 'This coupon does not exist.' });
    }
    return { code, description: coupon.description, discountCents: quoteOf(body.items, code).discountCents };
  },
};

export const ADDRESSES: Address[] = [
  { id: 1, label: 'Home', street: '214 Haywood Rd', unit: 'Apt 3B', city: 'Asheville', state: 'NC', zip: '28806', isDefault: true },
  { id: 2, label: 'Work', street: '45 Patton Ave', unit: 'Suite 200', city: 'Asheville', state: 'NC', zip: '28801', isDefault: false },
];

const SHIP_TO = { name: 'Maya Thompson', street: '214 Haywood Rd', unit: 'Apt 3B', city: 'Asheville', state: 'NC', zip: '28806' };
const CUSTOMER = { name: 'Maya Thompson', email: 'maya.thompson@example.com' };

/** Maya's order of today: the cart of the mocks with WELCOME10, in four payments. */
export const ORDER: Order = {
  id: 10,
  number: 'AF-10010',
  status: 'processing',
  placedOn: '2026-11-27',
  deliveredOn: null,
  subtotalCents: 19100,
  discountCents: 1910,
  couponCode: 'WELCOME10',
  shippingCents: 0,
  taxCents: 1203,
  totalCents: 18393,
  paymentPlan: 'pay_in_4',
  shipTo: SHIP_TO,
  customer: CUSTOMER,
  items: [
    { id: 21, productId: 1, name: 'Enameled Dutch Oven, 5.5 qt', color: 'Persimmon', image: '/images/enameled-dutch-oven-5-5-qt-1.jpg', unitPriceCents: 12900, quantity: 1, discountCents: 1290, returnableQuantity: 1 },
    { id: 22, productId: 7, name: 'Stoneware Cup & Saucer', color: 'Lagoon', image: '/images/stoneware-cup-and-saucer-1.jpg', unitPriceCents: 2200, quantity: 2, discountCents: 440, returnableQuantity: 2 },
    { id: 23, productId: 20, name: 'Beeswax Taper Candles, pair', color: null, image: '/images/beeswax-taper-candles-1.jpg', unitPriceCents: 1800, quantity: 1, discountCents: 180, returnableQuantity: 1 },
  ],
  installments: [
    { sequence: 1, dueOn: '2026-11-27', amountCents: 4599, paidOn: '2026-11-27' },
    { sequence: 2, dueOn: '2026-12-11', amountCents: 4598, paidOn: null },
    { sequence: 3, dueOn: '2026-12-25', amountCents: 4598, paidOn: null },
    { sequence: 4, dueOn: '2027-01-08', amountCents: 4598, paidOn: null },
  ],
  returns: [],
};

/** The same order three days after it was delivered: its items can go back. */
export const DELIVERED: Order = { ...ORDER, id: 11, number: 'AF-10011', status: 'delivered', placedOn: '2026-11-17', deliveredOn: '2026-11-24' };

/** An older order, paid in full, whose only item went back. */
export const RETURNED: Order = {
  ...ORDER,
  id: 1,
  number: 'AF-10001',
  status: 'delivered',
  placedOn: '2026-09-02',
  deliveredOn: '2026-09-08',
  subtotalCents: 5400,
  discountCents: 0,
  couponCode: null,
  shippingCents: 695,
  taxCents: 378,
  totalCents: 6473,
  paymentPlan: 'full',
  items: [{ id: 1, productId: 4, name: 'Maple Cutting Board', color: null, image: '/images/maple-cutting-board-1.jpg', unitPriceCents: 5400, quantity: 1, discountCents: 0, returnableQuantity: 0 }],
  installments: [],
  returns: [{ id: 1, orderId: 1, status: 'approved', reason: 'Not what I expected', refundCents: 5778, requestedOn: '2026-09-13', decidedOn: '2026-09-15', items: [{ orderItemId: 1, quantity: 1 }] }],
};

/** What the account screens read, for Maya. */
export const ACCOUNT_ROUTES: Record<string, MockRoute> = {
  ...SHOP_ROUTES,
  'GET /api/me/addresses': ADDRESSES,
  'GET /api/orders': [ORDER, DELIVERED, RETURNED],
  'GET /api/orders/10': ORDER,
  'GET /api/orders/11': DELIVERED,
  'GET /api/orders/1': RETURNED,
};

export const SUMMARY: AdminSummary = { salesTodayCents: 128460, ordersToday: 11, toShip: 7, returnRequests: 1, lowStock: 3 };

/** Hannah's delivered Dutch oven, with a return waiting for the shop's decision. */
export const RETURN_ORDER: Order = {
  ...ORDER,
  id: 6,
  number: 'AF-10006',
  status: 'delivered',
  placedOn: '2026-11-18',
  deliveredOn: '2026-11-23',
  subtotalCents: 12900,
  discountCents: 0,
  couponCode: null,
  taxCents: 903,
  totalCents: 13803,
  paymentPlan: 'full',
  customer: { name: 'Hannah Lee', email: 'hannah.lee@example.com' },
  items: [{ ...ORDER.items[0]!, id: 9, color: 'Juniper', discountCents: 0, returnableQuantity: 0 }],
  installments: [],
  returns: [{ id: 2, orderId: 6, status: 'requested', reason: 'Arrived damaged', refundCents: 13803, requestedOn: '2026-11-26', decidedOn: null, items: [{ orderItemId: 9, quantity: 1 }] }],
};

const CATEGORY_ID: Record<string, number> = { 'cookware': 1, 'tableware': 2, 'coffee-and-tea': 3, 'home': 4 };

export const ADMIN_PRODUCTS: AdminProduct[] = PRODUCTS.map((product) => ({
  ...product,
  description: `About the ${product.name}.`,
  images: [product.image],
  active: product.slug !== 'beeswax-taper-candles',
  categoryId: CATEGORY_ID[product.category]!,
}));

export const COUPON_LIST: Coupon[] = [
  { id: 1, code: 'WELCOME10', kind: 'percent', value: 10, minOrderCents: 0, validUntil: null, onePerCustomer: true, active: true, uses: 312, description: '10% off' },
  { id: 2, code: 'COZY15', kind: 'amount', value: 1500, minOrderCents: 10000, validUntil: '2026-12-31', onePerCustomer: false, active: true, uses: 48, description: '$15.00 off' },
  { id: 3, code: 'HARVEST20', kind: 'percent', value: 20, minOrderCents: 0, validUntil: '2026-10-31', onePerCustomer: false, active: true, uses: 127, description: '20% off' },
];

export const PEOPLE: User[] = [DANIEL, NORA, MAYA];

/** What the store admin reads. */
export const ADMIN_ROUTES: Record<string, MockRoute> = {
  ...SHOP_ROUTES,
  'GET /api/admin/summary': SUMMARY,
  'GET /api/admin/orders': [ORDER, RETURN_ORDER],
  'GET /api/admin/products': ADMIN_PRODUCTS,
  'GET /api/admin/coupons': COUPON_LIST,
  'GET /api/admin/users': PEOPLE,
};
