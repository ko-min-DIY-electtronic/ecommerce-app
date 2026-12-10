import type { CartItem } from './cartStore';
import type { WishlistItem } from './wishlistStore';

function getItems(state: unknown): Record<string, unknown>[] {
  if (state === undefined) return [];
  if (!state || typeof state !== 'object' || !('items' in state) || !Array.isArray(state.items)) {
    throw new Error('Invalid saved shopping data');
  }
  const ids = new Set<number>();
  return state.items.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid saved item');
    const value = item as Record<string, unknown>;
    if (typeof value.id !== 'number' || !Number.isSafeInteger(value.id) || value.id <= 0 ||
        ids.has(value.id) || typeof value.name !== 'string' || typeof value.image !== 'string' ||
        typeof value.price !== 'number' || !Number.isFinite(value.price) || value.price < 0) {
      throw new Error('Invalid saved item');
    }
    ids.add(value.id);
    return value;
  });
}

export function restoreCart(state: unknown): CartItem[] {
  return getItems(state).map((item) => {
    if (typeof item.quantity !== 'number' || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      throw new Error('Invalid saved quantity');
    }
    return { id: item.id as number, name: item.name as string, price: item.price as number, image: item.image as string, quantity: item.quantity };
  });
}

export function restoreWishlist(state: unknown): WishlistItem[] {
  return getItems(state).map((item) => {
    if (typeof item.brand !== 'string') throw new Error('Invalid saved brand');
    return { id: item.id as number, name: item.name as string, price: item.price as number, image: item.image as string, brand: item.brand };
  });
}
