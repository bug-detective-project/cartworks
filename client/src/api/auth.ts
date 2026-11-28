import { ApiError, request } from './http.ts';
import type { User } from './types.ts';

/** Who is signed in, or null for a guest. */
export async function getMe(signal?: AbortSignal): Promise<User | null> {
  try {
    return await request<User>('/api/me', { signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export const signIn = (body: { email: string; password: string }) => request<User>('/api/auth/signin', { method: 'POST', body });
export const register = (body: { name: string; email: string; password: string }) => request<User>('/api/auth/register', { method: 'POST', body });
export const signOut = () => request<void>('/api/auth/signout', { method: 'POST' });
