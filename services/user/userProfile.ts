import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  readLegacyUserProfile,
  setStoredAuthToken,
} from '../auth/authStorage';

export interface User {
  _id: string;
  userName: string;
  phoneNumber: string;
  isVerified: boolean;
  role: string;
}

export interface UserProfile {
  token: string;
  user: User;
}

const AUTH_STORAGE_KEY = 'auth-storage';

export const saveUserProfile = async (profile: UserProfile): Promise<void> => {
  try {
    if (!profile) {
      throw new Error('Profile data is required');
    }

    if (!profile.token || profile.token.trim() === '') {
      throw new Error('Token is required and cannot be empty');
    }

    if (!profile.user) {
      throw new Error('User data is required');
    }

    await setStoredAuthToken(profile.token);
  } catch (error) {
    console.error('Error saving user profile:', error);
    throw error;
  }
};

export const getUserProfile = async (): Promise<UserProfile | null> => {
  try {
    const token = await getStoredAuthToken();
    if (!token) return null;

    const rawAuthStorage = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (rawAuthStorage) {
      const parsed = JSON.parse(rawAuthStorage);
      const user = parsed?.state?.user;
      if (user) {
        return { token, user };
      }
    }

    const legacy = await readLegacyUserProfile();
    if (legacy?.user) {
      return { token, user: legacy.user };
    }

    return null;
  } catch (error) {
    console.error('Error getting user profile:', error);
    return null;
  }
};

export const getAuthToken = async (): Promise<string | null> => {
  return getStoredAuthToken();
};

export const clearUserProfile = async (): Promise<void> => {
  await clearStoredAuthToken();
};

export const updateUserProfile = async (
  updates: Partial<User>
): Promise<void> => {
  try {
    const rawAuthStorage = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (!rawAuthStorage) return;

    const parsed = JSON.parse(rawAuthStorage);
    if (parsed?.state?.user) {
      parsed.state.user = { ...parsed.state.user, ...updates };
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(parsed));
    }
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
};
