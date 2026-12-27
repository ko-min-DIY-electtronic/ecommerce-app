import { useCartStore } from '../../store/cartStore';
import { useCheckoutStore } from '../../store/checkoutStore';
import { createSubmission, paymentOptions } from '../../utils/checkoutSubmission.mjs';
import { addressQuery, resolveDelivery } from '../../utils/checkoutDelivery.mjs';
import { getDeliveries } from '../delivery/getDeliveries';
import { getDeliveryZone } from '../delivery/getDeliveryZone';
import { getUserProfileById } from '../user/getUserProfileById';
import { getUserAddresses } from '../user/getUserAddresses';
import { getSwitches } from '../utils/getSwitches';
import { createOrder } from './createOrder';

export const loadMethods = owner => paymentOptions(owner, getUserProfileById, getSwitches);

export const submission = createSubmission({
  cart: useCartStore.getState,
  checkout: useCheckoutStore.getState,
  options: async owner => {
    const { session } = useCartStore.getState();
    const result = await loadMethods(owner);
    if (session !== useCartStore.getState().session) throw new Error('Session changed');
    if (!Array.isArray(result.addresses)) {
      result.addresses = await addressQuery(owner, session, getUserAddresses).queryFn();
    }
    return result;
  },
  rates: address => resolveDelivery(address, getDeliveryZone, getDeliveries),
  post: createOrder,
});
