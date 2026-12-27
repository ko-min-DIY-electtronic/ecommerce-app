import api from '../api';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';

export interface UpdatePhoneNumberRequest {
  newPhoneNumber: string;
}

export interface UpdatePhoneNumberResponse {
  success: boolean;
  message: string;
  data?: {
    user: {
      _id: string;
      userName: string;
      phoneNumber: string;
      role: string;
      isVerified: boolean;
      updatedAt: string;
    };
  };
}

export const updatePhoneNumber = async (
  newPhoneNumber: string
): Promise<UpdatePhoneNumberResponse> => {
  const session = useCartStore.getState().session;
  const owner = useAuthStore.getState().user?._id;
  if (!owner) throw new Error('No active account');
  const { data } = await api.patch('/api/v1/phone-number-change', { newPhoneNumber });
  const auth = useAuthStore.getState();
  const profile = data?.data?.user;
  if (session !== useCartStore.getState().session || auth.user?._id !== owner ||
      data?.success !== true || profile?._id !== owner ||
      typeof profile.phoneNumber !== 'string' || !profile.phoneNumber.trim() ||
      typeof profile.isVerified !== 'boolean') {
    throw new Error('Invalid or stale profile update');
  }
  // Zustand persists this update together with the current account.
  auth.updatePhoneNumber(profile.phoneNumber, profile.isVerified);
  return data;
};
