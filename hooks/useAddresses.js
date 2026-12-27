import { useIsFocused } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCartStore } from '../store/cartStore';
import { useCheckoutStore } from '../store/checkoutStore';
import { addressQuery } from '../utils/checkoutDelivery.mjs';
import { getUserAddresses } from '../services/user/getUserAddresses';

export function useAddresses() {
  const focused = useIsFocused();
  const owner = useCartStore(state => state.owner);
  const session = useCartStore(state => state.session);
  const options = addressQuery(owner, session, getUserAddresses);
  const query = useQuery({ ...options, enabled: focused && Boolean(owner) });
  return {
    focused,
    addresses: query.data ?? [],
    loading: Boolean(owner) && (query.isPending || query.isFetching),
    error: query.isError || !owner ? 'လိပ်စာများ မရရှိပါ။' : null,
    retry: () => query.refetch(),
  };
}

export function useAddressesChanged() {
  const client = useQueryClient();
  const session = useCartStore(state => state.session);
  return () => {
    const cart = useCartStore.getState();
    if (cart.session !== session || !cart.owner) return;
    useCheckoutStore.getState().resetDelivery();
    // Cancel an old read before a focused screen fetches the changed addresses.
    void client.resetQueries({ queryKey: ['addresses', cart.owner, session] });
  };
}
