import { vi } from 'vitest';
import type { CartItem } from '../store/cartSlice.ts';
import type { Category, User } from '../api/types.ts';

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
export const PRIYA: User = { id: 2, email: 'priya@alderandfinch.example', name: 'Priya Nair', phone: null, role: 'staff', joinedOn: '2025-01-15' };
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
