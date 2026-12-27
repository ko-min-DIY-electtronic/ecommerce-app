import { useIsFocused } from '@react-navigation/native';
import { getOrderDetail } from '../services/order/getOrderDetail';
import { detailQuery } from '../utils/orderDetail.mjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { getOrderHistory } from '../services/order/getOrderHistory';
import { historyQuery } from '../utils/orderHistory.mjs';

export function useOrderSession() {
  const focused = useIsFocused();
  const userId = useAuthStore(state => state.user?._id);
  const session = useCartStore(state => state.session);
  const owner = useCartStore(state => state.owner);
  const signedIn = Boolean(owner && owner === userId);
  return { signedIn, owner, session, enabled: signedIn && focused };
}

export function useOrderHistory() {
  const { owner, session, enabled, signedIn } = useOrderSession();
  const query = useQuery({ ...historyQuery(owner, session, getOrderHistory), enabled });
  return { query, signedIn, session };
}

export function useOrderDetail(id) {
  const client = useQueryClient();
  const { owner, session, enabled, signedIn } = useOrderSession();
  const valid = typeof id === 'string' && Boolean(id.trim());
  const query = useQuery({ ...detailQuery(client, owner, session, id, getOrderDetail), enabled: enabled && valid });
  return { query, signedIn, owner, session, valid };
}
