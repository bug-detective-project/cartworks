import { request } from './http.ts';
import type { Category } from './types.ts';

export const listCategories = (signal?: AbortSignal) => request<Category[]>('/api/categories', { signal });
