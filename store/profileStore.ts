import { create } from 'zustand';

interface ProfileState {
  name: string;
  email: string;
  phone: string;
  address: string;
  active: boolean;
  updateProfile: (name: string, email: string) => void;
  updateShipping: (phone: string, address: string) => void;
  logOut: () => void;
  useDemoProfile: () => void;
}

const demo = { name: 'Sarah Johnson', email: 'sarah.johnson@example.com', phone: '', address: '', active: true };

export const useProfileStore = create<ProfileState>((set) => ({
  ...demo,
  updateProfile: (name, email) => set({ name, email }),
  updateShipping: (phone, address) => set({ phone, address }),
  logOut: () => set({ name: '', email: '', phone: '', address: '', active: false }),
  useDemoProfile: () => set(demo),
}));
