import api from '../api';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';

export interface UpdateUsernameRequest {
  userName: string;
}

export interface UpdateUsernameResponse {
  success: boolean;
  message: string;
  data?: {
    user: {
      _id: string;
      userName: string;
    };
  };
}

export const updateUsername = async (
  userName: string
): Promise<UpdateUsernameResponse> => {
  const session = useCartStore.getState().session;
  const owner = useAuthStore.getState().user?._id;
  if (!owner) throw new Error('No active account');
  const { data } = await api.patch('/api/v1/username-change', { userName });
  const auth = useAuthStore.getState();
  const profile = data?.data?.user;
  if (session !== useCartStore.getState().session || auth.user?._id !== owner ||
      data?.success !== true || profile?._id !== owner ||
      typeof profile.userName !== 'string' || !profile.userName.trim()) {
    throw new Error('Invalid or stale profile update');
  }
  // Zustand persists this update together with the current account.
  auth.updateUsername(profile.userName);
  return data;
};
