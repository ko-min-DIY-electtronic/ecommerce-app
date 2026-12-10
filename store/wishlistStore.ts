import { create } from 'zustand';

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

export const useWishlistStore = create<WishlistStore>((set) => ({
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
}));
