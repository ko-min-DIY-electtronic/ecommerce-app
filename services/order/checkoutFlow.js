import { guestOptions, guestZone, guestBusy, submitGuest } from './guest';
import { useCartStore } from '../../store/cartStore';
import { useCheckoutStore } from '../../store/checkoutStore';
import { createSubmission, paymentOptions } from '../../utils/checkoutSubmission.mjs';
import { addressQuery, matchesAddress, resolveDelivery } from '../../utils/checkoutDelivery.mjs';
import { getDeliveries } from '../delivery/getDeliveries';
import { getDeliveryZone } from '../delivery/getDeliveryZone';
import { getUserProfileById } from '../user/getUserProfileById';
import { getUserAddresses } from '../user/getUserAddresses';
import { getSwitches } from '../utils/getSwitches';
import { createOrder } from './createOrder';
import lookup from '../products/getProductById';
import { validateCart } from '../../utils/stockReview.mjs';

export const loadMethods = owner => owner === null ? guestOptions() : paymentOptions(owner, getUserProfileById, getSwitches);
export const checkStock = (snapshot, options) => validateCart(snapshot, lookup, options);

export async function refreshDelivery(owner, info) {
  if (!info) return null;
  try {
    if (owner === null) return { ...info, ...await guestZone(info) };
    const [addresses, delivery] = await Promise.all([
      addressQuery(owner, useCartStore.getState().session, getUserAddresses).queryFn(),
      resolveDelivery(info, getDeliveryZone, getDeliveries),
    ]);
    const address = addresses.find(row => row._id === info.addressId);
    if (!matchesAddress(info, address) ||
        ['deliveryZone', 'policyVersion', 'deliveryFee', 'additionalWeightCharge'].some(key => info[key] !== delivery[key])) return null;
    return { ...info, ...delivery };
  } catch {
    return null;
  }
}

const registered = createSubmission({
  stock: checkStock,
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

export const submission = {
  isBusy: () => registered.isBusy() || guestBusy(),
  submit: (draft, owner, current, options) => owner === null
    ? submitGuest(draft, current, options, checkStock)
    : registered.submit(draft, owner, current, options),
};
