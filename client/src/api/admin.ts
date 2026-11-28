import { request } from './http.ts';
import type { AdminProduct, AdminSummary, Coupon, CouponInput, Order, OrderStatus, ProductChanges, ProductInput, ReturnRequest, Role, User } from './types.ts';

export const getSummary = (signal?: AbortSignal) => request<AdminSummary>('/api/admin/summary', { signal });
export const listAllOrders = (signal?: AbortSignal) => request<Order[]>('/api/admin/orders', { signal });
export const updateOrderStatus = (id: number, status: OrderStatus) => request<Order>(`/api/admin/orders/${id}`, { method: 'PATCH', body: { status } });
export const decideReturn = (id: number, decision: 'approve' | 'refuse') => request<ReturnRequest>(`/api/admin/returns/${id}`, { method: 'PATCH', body: { decision } });

export const listAllProducts = (signal?: AbortSignal) => request<AdminProduct[]>('/api/admin/products', { signal });
export const createProduct = (body: ProductInput) => request<AdminProduct>('/api/admin/products', { method: 'POST', body });
export const updateProduct = (id: number, body: ProductChanges) => request<AdminProduct>(`/api/admin/products/${id}`, { method: 'PATCH', body });
export const deleteProduct = (id: number) => request<void>(`/api/admin/products/${id}`, { method: 'DELETE' });

export const listCoupons = (signal?: AbortSignal) => request<Coupon[]>('/api/admin/coupons', { signal });
export const createCoupon = (body: CouponInput) => request<Coupon>('/api/admin/coupons', { method: 'POST', body });
export const deleteCoupon = (id: number) => request<void>(`/api/admin/coupons/${id}`, { method: 'DELETE' });

export const listUsers = (signal?: AbortSignal) => request<User[]>('/api/admin/users', { signal });
export const updateRole = (id: number, role: Role) => request<User>(`/api/admin/users/${id}/role`, { method: 'PUT', body: { role } });

export const getToday = (signal?: AbortSignal) => request<{ today: string }>('/api/today', { signal });
