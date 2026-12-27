import { useLayoutEffect, useMemo, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import { hasPendingOrder } from '../store/checkoutStore';
import { getOrderDetail } from '../services/order/getOrderDetail';
import handleGetProductById from '../services/products/getProductById';
import { detailKey, syncStatus } from '../utils/orderDetail.mjs';
import { createReorder } from '../utils/reorder.mjs';

export function useReorder() {
  const [state, setState] = useState(null);
  const client = useQueryClient();
  const navigation = useNavigation();
  const owner = useCartStore(cart => cart.owner);
  const session = useCartStore(cart => cart.session);
  const actions = useMemo(() => createReorder({
    owner, session, getCart: useCartStore.getState, pending: hasPendingOrder,
    active: () => navigation.isFocused() && useAuthStore.getState().user?._id === owner,
    fetchOrder: getOrderDetail, lookup: handleGetProductById,
    onOrder: order => {
      client.setQueryData(detailKey(owner, session, order._id), order);
      syncStatus(client, owner, session, order);
    },
    onChange: setState,
    onAdded: () => router.push('/(tabs)/cart'),
  }), [client, navigation, owner, session]);

  useLayoutEffect(() => {
    const unsubscribe = navigation.addListener('blur', actions.cancel);
    return () => {
      unsubscribe();
      actions.cancel();
    };
  }, [actions, navigation]);

  return { state, actions };
}
