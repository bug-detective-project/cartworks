import { request } from './http.ts';
import type { Category, Product, ProductSummary, Review, ReviewInput } from './types.ts';

export type Sort = 'featured' | 'price_asc' | 'price_desc' | 'top_rated';

export const listCategories = (signal?: AbortSignal) => request<Category[]>('/api/categories', { signal });

export function listProducts(filters: { category?: string; q?: string; sort?: Sort }, signal?: AbortSignal): Promise<{ items: ProductSummary[] }> {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value) as [string, string][]);
  return request(`/api/products${query.size > 0 ? `?${query}` : ''}`, { signal });
}

export const getProduct = (slug: string, signal?: AbortSignal) => request<Product>(`/api/products/${encodeURIComponent(slug)}`, { signal });
export const listReviews = (slug: string, signal?: AbortSignal) => request<Review[]>(`/api/products/${encodeURIComponent(slug)}/reviews`, { signal });
export const createReview = (slug: string, body: ReviewInput) => request<Review>(`/api/products/${encodeURIComponent(slug)}/reviews`, { method: 'POST', body });
