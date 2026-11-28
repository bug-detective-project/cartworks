import { request } from './http.ts';
import type { Address, AddressInput, User } from './types.ts';

export const updateMe = (body: { name: string; email: string; phone: string | null }) => request<User>('/api/me', { method: 'PATCH', body });
export const changePassword = (body: { currentPassword: string; newPassword: string }) => request<void>('/api/me/password', { method: 'PUT', body });
export const listAddresses = (signal?: AbortSignal) => request<Address[]>('/api/me/addresses', { signal });
export const createAddress = (body: AddressInput) => request<Address>('/api/me/addresses', { method: 'POST', body });
export const updateAddress = (id: number, body: AddressInput) => request<Address>(`/api/me/addresses/${id}`, { method: 'PUT', body });
export const deleteAddress = (id: number) => request<void>(`/api/me/addresses/${id}`, { method: 'DELETE' });
