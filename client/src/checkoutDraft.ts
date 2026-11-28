import type { ShippingValues } from './forms/schemas.ts';

/**
 * What is typed at the checkout is kept for the visit, so a sign-in in the middle of it loses
 * nothing. The draft belongs to the account that typed it: another account in the same tab never
 * sees it, and signing out forgets it.
 */
const DRAFT_KEY = 'cartworks.checkout.v1';

export function loadDraft(userId: number): Partial<ShippingValues> | undefined {
  try {
    const stored = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null') as ({ userId?: unknown } & Partial<ShippingValues>) | null;
    if (!stored || typeof stored !== 'object' || stored.userId !== userId) {
      return undefined;
    }
    const { userId: _owner, ...draft } = stored;
    return draft;
  } catch {
    return undefined;
  }
}

export function saveDraft(userId: number, typed: Partial<ShippingValues>): void {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...typed, userId }));
}

export function forgetDraft(): void {
  sessionStorage.removeItem(DRAFT_KEY);
}
