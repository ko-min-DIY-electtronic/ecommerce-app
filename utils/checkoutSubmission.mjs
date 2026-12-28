import { matchesAddress } from './checkoutDelivery.mjs';
import { reviewCart } from './checkoutReview.mjs';

export const COD = 'cash-on-delivery';
export const KPAY = 'k-pay';

export async function paymentOptions(owner, getProfile, getSwitches) {
  const [profile, switches] = await Promise.all([getProfile(owner), getSwitches()]);
  const user = profile?.data?.user;
  if (!owner || !profile?.success || user?._id !== owner || typeof user.isBanned !== 'boolean' ||
      switches?.status !== 'success' || !Array.isArray(switches.data)) {
    throw new Error('Payment settings unavailable');
  }
  const flag = name => {
    const rows = switches.data.filter(row => row?.name === name);
    const value = rows.length === 1 ? rows[0].value : null;
    if (typeof value !== 'boolean') throw new Error('Missing payment setting');
    return value;
  };
  const cod = flag('cod');
  const kpay = flag('kpay') && switches.kpayAvailable !== false;
  return {
    methods: [cod && !user.isBanned && COD, kpay && KPAY].filter(Boolean),
    addresses: profile.data.userAddressInfo,
  };
}

export function validReview(cart, draft) {
  if (!cart.ready || cart.owner === undefined || cart.revision !== draft.cartRevision ||
      !draft.contactInfo || !draft.addressInfo?.fullAddress?.trim()) return false;
  const review = reviewCart(cart.items, draft.addressInfo);
  if (!review || review.orderItems.length !== draft.orderItems?.length) return false;
  return review.orderItems.every((item, i) =>
    ['id', 'price', 'quantity', 'weight'].every(key => item[key] === draft.orderItems[i]?.[key])) &&
    Object.entries(review.orderSummary).every(([key, value]) => draft.orderSummary?.[key] === value);
}

export function orderRequest({ addressInfo, paymentInfo, orderSummary, orderItems }) {
  const { subtotal, totalWeight, shippingFee, overweightCharge, grandTotal } = orderSummary;
  const common = {
    products: orderItems.map(item => ({ stockId: String(item.id), quantity: item.quantity })),
    address: addressInfo.fullAddress,
    deliveryZone: addressInfo.deliveryZone,
    platform: 'ecommerce',
    paymentMethod: paymentInfo.selectedMethod,
  };
  if (addressInfo.policyVersion === 2) {
    return {
      ...common, addressId: addressInfo.addressId, policyVersion: 2, expectedTotal: grandTotal,
      attemptId: [Date.now(), Math.random(), Math.random()].map(n => n.toString(36).replace('.', '')).join('_'),
    };
  }
  return {
    ...common,
    delivery: {
      totalWeight, calculatedDeliveryFee: shippingFee + overweightCharge,
      baseDeliveryFee: shippingFee, additionalWeightCharge: overweightCharge,
    },
    subTotal: subtotal, tax: 0, discount: 0, finalAmount: grandTotal, paidAmount: grandTotal,
  };
}

export function validAttemptResponse(response, attempt) {
  const order = response?.data;
  return Boolean(response?.success && attempt?.attemptId && order?.policyVersion === 2 &&
    order.deliveryPaymentType === 'pay_to_courier' && order.paymentMethod === attempt.method &&
    Number.isFinite(attempt.expectedTotal) && order.finalAmount === attempt.expectedTotal &&
    typeof order.orderId === 'string' && order.orderId.trim());
}

// One shared synchronous lock across every mount and both checkout routes.
export function createSubmission({ cart, checkout, options, rates, stock, post }) {
  let busy = false;
  async function submit(draft, owner, active = () => true, validation = {}) {
    if (busy) return { kind: 'busy' };
    const { session, revision } = cart();
    const current = () => cart().session === session && cart().owner === owner;
    if (!owner || !current() || checkout().checkoutData !== draft) return { kind: 'review' };
    if (draft.attempt || draft.orderResponse) return { kind: 'pending' };
    if (!validReview(cart(), draft)) return { kind: 'review' };
    busy = true;
    try {
      const checking = () => current() && active() && !validation.signal?.aborted &&
        cart().revision === revision && checkout().checkoutData === draft;
      const result = await stock(cart(), { ...validation, current: checking });
      if (!current() || !active() || validation.signal?.aborted) return { kind: 'stale' };
      if (!checking()) return { kind: 'review' };
      if (result.kind !== 'unchanged') return result;
      validation.onValidated?.();
      const method = draft.paymentInfo?.selectedMethod;
      const info = draft.addressInfo;
      const [available, delivery] = await Promise.all([
        options(owner),
        rates(info).catch(error => {
          if (error.message === 'Zone unavailable' || error.message === 'Zone mismatch') return {};
          throw error;
        }),
      ]);
      if (!current() || !active() || validation.signal?.aborted) return { kind: 'stale' };
      const address = available.addresses?.find(row => row._id === info.addressId);
      if (checkout().checkoutData !== draft || cart().revision !== revision ||
          !matchesAddress(info, address) ||
          ['deliveryZone', 'policyVersion', 'deliveryFee', 'additionalWeightCharge'].some(key => info[key] !== delivery[key])) {
        return { kind: 'review' };
      }
      if (!available.methods.includes(method)) return { kind: 'method' };
      const payload = orderRequest(draft);
      if (!await checkout().beginAttempt(method, revision, payload.attemptId)) return { kind: 'storage' };
      if (!current()) return { kind: 'stale' };
      const marked = checkout().checkoutData;
      if (!active() || validation.signal?.aborted || cart().revision !== revision || marked.addressInfo !== info ||
          marked.paymentInfo !== draft.paymentInfo || marked.orderSummary !== draft.orderSummary) {
        checkout().discardAttempt();
        return { kind: 'review' };
      }
      let response;
      try {
        response = await post(payload);
      } catch (error) {
        if (!current()) return { kind: 'stale' };
        // Only definitive validation rejections allow a fresh submission.
        if (error?.response?.data?.code === "PAYMENT_DISABLED") { checkout().discardAttempt(); return { kind: "method" }; }
        if ([400, 422].includes(error?.response?.status) && !error.response.data?.data?.orderId) {
          checkout().discardAttempt();
          return { kind: error.response.data?.code === 'CHECKOUT_UPDATE_REQUIRED' ? 'update' : 'rejected' };
        }
        return { kind: 'unknown' };
      }
      if (!current() || checkout().checkoutData.attempt !== marked.attempt) return { kind: 'stale' };
      const order = response?.data;
      if (payload.attemptId && !validAttemptResponse(response, marked.attempt)) return { kind: 'unknown' };
      if (!response?.success || typeof order?.orderId !== 'string' || !order.orderId.trim()) {
        return { kind: 'unknown' };
      }
      // The signed redirect is transient. Only persist the order reference.
      const saved = await checkout().setOrderResponse({
        orderId: order.orderId, status: order.status, totalAmount: order.finalAmount ?? order.totalAmount,
      }, revision);
      if (!current()) return { kind: 'stale' };
      if (!saved) return { kind: 'unknown' };
      return { kind: 'pending', redirect: method === KPAY ? order.kpay : null };
    } catch {
      return { kind: checkout().checkoutData.attempt ? 'unknown' : 'retry' };
    } finally {
      busy = false;
    }
  }
  return { submit, isBusy: () => busy };
}
