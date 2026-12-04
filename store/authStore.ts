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
        try {
          await setStoredAuthToken(token);
          set({ isAuthenticated: true, user, token });
        } catch (error) {
          console.error('Error saving auth session:', error);
          throw error;
        }
      },
      logout: async () => {
        try {
          await clearStoredAuthToken();
        } catch (error) {
          console.error('Error clearing stored auth token:', error);
        } finally {
          disconnectSocket();
          set({
            isAuthenticated: false,
            user: null,
            token: null,
            passwordChangeToken: null,
          });
        }
      },
      continueAsGuest: () =>
        set({
          isAuthenticated: false,
          user: null,
          token: null,
          passwordChangeToken: null,
        }),
      initializeAuth: async () => {
        try {
          const token = await getStoredAuthToken();
          let currentUser = get().user;

          if (!currentUser) {
            const legacy = await readLegacyUserProfile();
            if (legacy?.user) {
              currentUser = legacy.user;
            }
          }

          if (!token) {
            get().continueAsGuest();
            return { authenticated: false, reason: 'guest' };
          }

          const validation = await validateToken();

          if (validation.status === 'valid') {
            await clearLegacyUserProfile();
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

registerUnauthorizedHandler(async () => {
  await useAuthStore.getState().logout();
  unauthorizedRedirectHandler?.();
});
