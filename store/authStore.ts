import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearLegacyUserProfile,
  clearStoredAuthToken,
  getStoredAuthToken,
  readLegacyUserProfile,
  setStoredAuthToken,
} from '../services/auth/authStorage';
import { validateToken } from '../services/auth/validateToken';
import { registerUnauthorizedHandler } from '../services/api';
import { claimCart, resetCartSession, restoreCart, useCartStore } from './cartStore';
import { switchCheckout } from './checkoutStore';
import { disconnectSocket } from '../services/chat/socket';

export interface AuthUser {
  _id: string;
  userName: string;
  phoneNumber: string;
  isVerified: boolean;
  role: string;
}

export interface InitializeAuthResult {
  authenticated: boolean;
  reason: 'valid' | 'expired' | 'guest' | 'offline_cached';
}

interface AuthState {
  isAuthenticated: boolean;
  user: AuthUser | null;
  token: string | null;
  passwordChangeToken: string | null;
  isHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  login: (user: AuthUser, token: string) => Promise<void>;
  logout: () => Promise<void>;
  continueAsGuest: () => void;
  initializeAuth: () => Promise<InitializeAuthResult>;
  updateUsername: (userName: string) => void;
  updatePhoneNumber: (phoneNumber: string, isVerified: boolean) => void;
  setPasswordChangeToken: (token: string | null) => void;
}

let authGeneration = 0;
let unauthorizedRedirectHandler: (() => void) | null = null;

export const registerUnauthorizedRedirect = (handler: (() => void) | null) => {
  unauthorizedRedirectHandler = handler;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      user: null,
      token: null,
      passwordChangeToken: null,
      isHydrated: false,
      setHasHydrated: (hydrated: boolean) => set({ isHydrated: hydrated }),
      login: async (user, token) => {
        const generation = ++authGeneration;
        try {
          await setStoredAuthToken(token);
          if (generation !== authGeneration) throw new Error('Session changed');
          // Signup and OTP can return a profile without an ID. Use the existing
          // token validation response before assigning any guest items.
          if (!user?._id?.trim()) {
            const result = await validateToken();
            if (generation !== authGeneration) throw new Error('Session changed');
            const id = result.status === 'valid' && (result.data?.userId || result.data?.user?.id);
            if (!id || !id.trim()) {
              await clearStoredAuthToken();
              throw new Error('Could not verify account ID');
            }
            user = { ...user, _id: id };
          }
          await Promise.all([claimCart(user._id), switchCheckout(user._id)]);
          if (generation !== authGeneration) throw new Error('Session changed');
          set({ isAuthenticated: true, user, token });
        } catch (error) {
          console.warn('Could not establish the account session');
          throw error;
        }
      },
      logout: async () => {
        ++authGeneration;
        const cleared = resetCartSession();
        const checkout = switchCheckout(null);
        get().continueAsGuest();
        try {
          await Promise.all([clearStoredAuthToken(), cleared, checkout]);
        } catch (error) {
          console.error('Error clearing stored auth token:', error);
        } finally {
          disconnectSocket();
        }
      },
      continueAsGuest: () => {
        if (useCartStore.getState().owner) {
          void resetCartSession();
          void switchCheckout(null);
        }
        set({
          isAuthenticated: false,
          user: null,
          token: null,
          passwordChangeToken: null,
        });
      },
      initializeAuth: async () => {
        const generation = authGeneration;
        try {
          const token = await getStoredAuthToken();
          let currentUser = get().user;

          if (!currentUser) {
            const legacy = await readLegacyUserProfile();
            if (legacy?.user) {
              currentUser = legacy.user;
            }
          }

          if (generation !== authGeneration) return { authenticated: false, reason: 'guest' };
          if (!token) {
            get().continueAsGuest();
            return { authenticated: false, reason: 'guest' };
          }

          const validation = await validateToken();

          if (generation !== authGeneration) return { authenticated: false, reason: 'guest' };
          if (validation.status === 'valid') {
            const validatedId = validation.data?.userId ?? validation.data?.user?.id;
            if (validatedId && currentUser?._id && validatedId !== currentUser._id) {
              await get().logout();
              return { authenticated: false, reason: 'expired' };
            }
            if (validatedId && currentUser && !currentUser._id) {
              currentUser = { ...currentUser, _id: validatedId };
            }
            await clearLegacyUserProfile();
            if (generation !== authGeneration) return { authenticated: false, reason: 'guest' };
            set({
              isAuthenticated: Boolean(currentUser),
              user: currentUser,
              token,
            });
            return {
              authenticated: Boolean(currentUser),
              reason: currentUser ? 'valid' : 'guest',
            };
          }

          if (validation.status === 'invalid') {
            await get().logout();
            return { authenticated: false, reason: 'expired' };
          }

          // Network / 5xx error: preserve cached user session rather than logging out offline users
          if (currentUser) {
            set({
              isAuthenticated: true,
              user: currentUser,
              token,
            });
            return { authenticated: true, reason: 'offline_cached' };
          }

          return { authenticated: false, reason: 'offline_cached' };
        } catch (error) {
          console.error('Error initializing auth:', error);
          const currentUser = get().user;
          return {
            authenticated: Boolean(currentUser),
            reason: currentUser ? 'offline_cached' : 'guest',
          };
        }
      },
      updateUsername: (userName: string) => {
        const currentUser = get().user;
        if (currentUser) {
          set({
            user: {
              ...currentUser,
              userName,
            },
          });
        }
      },
      updatePhoneNumber: (phoneNumber: string, isVerified: boolean) => {
        const currentUser = get().user;
        if (currentUser) {
          set({
            user: {
              ...currentUser,
              phoneNumber,
              isVerified,
            },
          });
        }
      },
      setPasswordChangeToken: (token: string | null) => {
        set({ passwordChangeToken: token });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setHasHydrated(true);
        } else {
          useAuthStore.setState({ isHydrated: true });
        }
      },
    }
  )
);

// Also used on cold launches straight into a product or payment route.
export async function initializeShopping(): Promise<InitializeAuthResult> {
  const generation = authGeneration;
  const result = await useAuthStore.getState().initializeAuth();
  if (generation !== authGeneration) return result;
  const user = useAuthStore.getState().user;
  const owner = result.authenticated && user?._id?.trim() ? user._id : null;
  await Promise.all([restoreCart(owner), switchCheckout(owner, result.reason === 'valid')]);
  return result;
}

registerUnauthorizedHandler(async () => {
  // A guest request receiving 401 does not expire a signed-in session.
  if (!useAuthStore.getState().isAuthenticated && !useCartStore.getState().owner) return;
  await useAuthStore.getState().logout();
  unauthorizedRedirectHandler?.();
});
