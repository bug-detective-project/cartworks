import { request } from './http.ts';
import type { Order, OrderInput, ReturnInput, ReturnRequest } from './types.ts';

export const createOrder = (body: OrderInput) => request<Order>('/api/orders', { method: 'POST', body });
export const listOrders = (signal?: AbortSignal) => request<Order[]>('/api/orders', { signal });
export const getOrder = (id: string | number, signal?: AbortSignal) => request<Order>(`/api/orders/${encodeURIComponent(id)}`, { signal });
export const requestReturn = (orderId: number, body: ReturnInput) => request<ReturnRequest>(`/api/orders/${orderId}/returns`, { method: 'POST', body });
