import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { shoppingStorage } from './shoppingStorage';
import { restoreCart } from './persistedItems';

export interface CartItem {
  id: number;
  name: string;
  price: number;
  image: string;
  quantity: number;
}

interface CartStore {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'quantity'>) => void;
  removeItem: (id: number) => void;
  clearCart: () => void;
  updateQuantity: (id: number, quantity: number) => void;
  getTotalItems: () => number;
  getTotalPrice: () => number;
}

export const useCartStore = create<CartStore>()(persist((set, get) => ({
  items: [],
  clearCart: () => set({ items: [] }),
  addItem: ({ id, name, price, image }) => {
    const item = { id, name, price, image };
    set((state) => {
      const existingItem = state.items.find((i) => i.id === item.id);
      if (existingItem) {
        return {
          items: state.items.map((i) =>
            i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
          ),
        };
      }
      return { items: [...state.items, { ...item, quantity: 1 }] };
    });
  },
  removeItem: (id) => {
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    }));
  },
  updateQuantity: (id, quantity) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, quantity } : item
      ),
    }));
  },
  getTotalItems: () => {
    const store = get();
    return store.items.reduce((total, item) => total + item.quantity, 0);
  },
  getTotalPrice: () => {
    const store = get();
    return store.items.reduce((total, item) => total + item.price * item.quantity, 0);
  },
}), {
  name: 'komin-cart',
  version: 1,
  migrate: () => { throw new Error('Unsupported saved cart version'); },
  storage: createJSONStorage(() => shoppingStorage),
  partialize: (state) => ({ items: state.items }),
  skipHydration: true,
  merge: (saved, current) => ({ ...current, items: restoreCart(saved) }),
}));
