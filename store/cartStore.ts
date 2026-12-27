import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { cartItem, createCartStorage, unitPrice } from '../utils/cartStorage.mjs';

export interface WholesaleTier {
  wholeSaleQuantity: number;
  wholeSaleUnitPrice: number;
  _id?: string;
}

export interface CartItem {
  id: number | string;
  productCode: string;
  unitWeight: number;
  name: string;
  price: number;
  image: string;
  quantity: number;
  retailUnitPrice: number;
  wholeSale?: WholesaleTier[];
}

type Product = Omit<CartItem, 'quantity' | 'price'> & { price?: number };
interface CartStore {
  items: CartItem[];
  owner: string | null;
  revision: number;
  session: number;
  ready: boolean;
  addItem: (item: Product, quantity?: number) => void;
  removeItem: (id: CartItem['id']) => void;
  updateQuantity: (id: CartItem['id'], quantity: number) => void;
  adjustQuantity: (id: CartItem['id'], delta: number) => void;
  clearCart: () => void;
  getTotalItems: () => number;
  getTotalPrice: () => number;
  getUnitPrice: (item: CartItem, quantity: number) => number;
}

const disk = createCartStorage(AsyncStorage);
const nextRevision = (previous: number) => Math.max(Date.now(), previous + 1);

export const useCartStore = create<CartStore>((set, get) => {
  const commit = (items: CartItem[]) => {
    const { ready, owner, revision } = get();
    if (!ready) return;
    const next = nextRevision(revision);
    void disk.save(owner, next, items);
    set({ items, revision: next });
  };

  return {
    items: [],
    owner: null,
    revision: 0,
    session: 0,
    ready: false,
    getUnitPrice: unitPrice,

    addItem: (product, quantity = 1) => {
      const item = cartItem(product, quantity);
      if (!item) return;
      const { items, updateQuantity } = get();
      const existing = items.find(row => row.id === item.id);
      if (existing) updateQuantity(existing.id, existing.quantity + quantity);
      else commit([...items, item]);
    },

    removeItem: id => get().updateQuantity(id, 0),
    // Read the latest quantity for each tap, including taps batched in one render.
    adjustQuantity: (id, delta) => {
      const item = get().items.find(row => row.id === id);
      if (item) get().updateQuantity(id, item.quantity + delta);
    },
    updateQuantity: (id, quantity) => {
      const { items } = get();
      const item = items.find(row => row.id === id);
      if (!item || !Number.isSafeInteger(quantity) || item.quantity === quantity) return;
      if (quantity <= 0) {
        commit(items.filter(row => row.id !== id));
        return;
      }
      const updated = { ...item, quantity, price: unitPrice(item, quantity) };
      commit(items.map(row => row === item ? updated : row));
    },
    clearCart: () => commit([]),
    getTotalItems: () => get().items.reduce((total, item) => total + item.quantity, 0),
    getTotalPrice: () => get().items.reduce((total, item) => total + item.price * item.quantity, 0),
  };
});

// Restore a single owner's cart only after the identity check has finished.
export async function restoreCart(owner: string | null) {
  const session = useCartStore.getState().session + 1;
  useCartStore.setState({ session, ready: false, owner, items: [] });
  const saved = await disk.load(owner);
  if (session !== useCartStore.getState().session) return;
  useCartStore.setState({
    items: saved?.items ?? [], revision: saved?.revision ?? 0, ready: true,
  });
}

// A single storage key changes ownership in place. Never merge two accounts.
export function claimCart(owner: string) {
  const state = useCartStore.getState();
  if (!owner.trim()) throw new Error('Missing cart owner');
  if (state.ready && state.owner === owner) return disk.flush();
  const items = state.ready && state.owner === null ? state.items : [];
  const revision = nextRevision(state.revision);
  useCartStore.setState({ owner, items, revision, session: state.session + 1, ready: true });
  return disk.save(owner, revision, items);
}

export function resetCartSession() {
  const state = useCartStore.getState();
  const revision = nextRevision(state.revision);
  useCartStore.setState({ session: state.session + 1, ready: true, owner: null, items: [], revision });
  return disk.save(null, revision, []);
}

export const flushCart = disk.flush;
