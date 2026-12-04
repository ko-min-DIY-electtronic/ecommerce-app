import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/**
 * Single source of truth for auth token persistence.
 * Uses expo-secure-store (iOS Keychain / Android Keystore) on native platforms
 * with an AsyncStorage fallback on web, plus one-time migration from legacy AsyncStorage keys.
 */
const AUTH_TOKEN_KEY = 'authToken';
const LEGACY_USER_PROFILE_KEY = 'userProfile';
const isWeb = Platform.OS === 'web';

export interface LegacyUser {
  _id: string;
  userName: string;
  phoneNumber: string;
  isVerified: boolean;
  role: string;
}

export interface LegacyUserProfile {
  token: string;
  user: LegacyUser;
}

export const readLegacyUserProfile =
  async (): Promise<LegacyUserProfile | null> => {
    try {
      const raw = await AsyncStorage.getItem(LEGACY_USER_PROFILE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as LegacyUserProfile;
      }
      return null;
    } catch (error) {
      console.error('Error reading legacy user profile:', error);
      return null;
    }
  };

export const clearLegacyUserProfile = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(LEGACY_USER_PROFILE_KEY);
  } catch (error) {
    console.error('Error clearing legacy user profile:', error);
  }
};

const getNativeSecureToken = async (): Promise<string | null> => {
  try {
    return await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  } catch (error) {
    // Recover cleanly if Keystore/Keychain entry was corrupted (e.g. after backup restore)
    console.error('Error reading from SecureStore, resetting entry:', error);
    try {
      await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
    } catch {
      // Ignore cleanup failure
    }
    return null;
  }
};

export const getStoredAuthToken = async (): Promise<string | null> => {
  try {
    if (!isWeb) {
      const secureToken = await getNativeSecureToken();
      if (secureToken && secureToken.trim() !== '') {
        return secureToken;
      }
    }

    // Check plaintext AsyncStorage authToken (used on web or pre-SecureStore app versions)
    const legacyToken = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (legacyToken && legacyToken.trim() !== '') {
      if (!isWeb) {
        await SecureStore.setItemAsync(AUTH_TOKEN_KEY, legacyToken);
        await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
      }
      return legacyToken;
    }

    // One-time fallback migration from legacy userProfile blob
    const legacy = await readLegacyUserProfile();
    if (legacy?.token && legacy.token.trim() !== '') {
      if (isWeb) {
        await AsyncStorage.setItem(AUTH_TOKEN_KEY, legacy.token);
      } else {
        await SecureStore.setItemAsync(AUTH_TOKEN_KEY, legacy.token);
      }
      return legacy.token;
    }

    return null;
  } catch (error) {
    console.error('Error getting stored auth token:', error);
    return null;
  }
};

export const setStoredAuthToken = async (token: string): Promise<void> => {
  if (!token || token.trim() === '') {
    throw new Error('Token is required and cannot be empty');
  }

  if (isWeb) {
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    await clearLegacyUserProfile();
  } else {
    await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
    await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, LEGACY_USER_PROFILE_KEY]);
  }
};

export const clearStoredAuthToken = async (): Promise<void> => {
  try {
    if (!isWeb) {
      try {
        await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
      } catch (secureError) {
        console.error('Error deleting token from SecureStore:', secureError);
      }
    }
    await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, LEGACY_USER_PROFILE_KEY]);
  } catch (error) {
    console.error('Error clearing stored auth token:', error);
    throw error;
  }
};
