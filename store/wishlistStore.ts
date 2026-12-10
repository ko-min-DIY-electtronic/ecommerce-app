import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { shoppingStorage } from './shoppingStorage';
import { restoreWishlist } from './persistedItems';

export interface WishlistItem {
  id: number;
  name: string;
  brand: string;
  price: number;
  image: string;
}

interface WishlistStore {
  items: WishlistItem[];
  addItem: (item: WishlistItem) => void;
  removeItem: (id: number) => void;
}

export const useWishlistStore = create<WishlistStore>()(persist((set) => ({
  items: [],
  addItem: ({ id, name, brand, price, image }) => {
    const item = { id, name, brand, price, image };
    set((state) => {
      if (state.items.some((i) => i.id === item.id)) {
        return { items: state.items.filter((i) => i.id !== item.id) };
      }
      return { items: [...state.items, item] };
    });
  },
  removeItem: (id) => {
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    }));
  },
}), {
  name: 'komin-wishlist',
  version: 1,
  migrate: () => { throw new Error('Unsupported saved wishlist version'); },
  storage: createJSONStorage(() => shoppingStorage),
  partialize: (state) => ({ items: state.items }),
  skipHydration: true,
  merge: (saved, current) => ({ ...current, items: restoreWishlist(saved) }),
}));
