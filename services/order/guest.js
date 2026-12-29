import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import api from '../api';
import { useCartStore } from '../../store/cartStore';
import { useCheckoutStore } from '../../store/checkoutStore';
import { orderRequest, validAttemptResponse, validReview } from '../../utils/checkoutSubmission.mjs';
import { guestOutcome } from '../../utils/guestCheckout.mjs';

const client = axios.create({ baseURL: api.defaults.baseURL + '/api/v1/guest', timeout: 15000 });
const read = async key => JSON.parse(await SecureStore.getItemAsync('guest.' + key) || 'null');
const save = (key, value) => SecureStore.setItemAsync('guest.' + key, JSON.stringify(value));
const cart = useCartStore.getState;
const checkout = useCheckoutStore.getState;
let starting, submitting = false;

async function request(path, key, body, signal) {
  const response = await client.request({ url: path, headers: key ? { Authorization: 'Bearer ' + key } : {},
    method: body ? 'POST' : 'GET', data: body, signal });
  if (!response.data?.success || !response.data.data) throw new Error('Guest checkout unavailable');
  return response.data.data;
}

async function sessionToken() {
  const active = await read('session');
  if (active?.token && Date.parse(active.expiresAt) > Date.now() + 60000) return active.token;
  const value = await request('/session', null, {});
  await save('session', value);
  return value.token;
}

async function guestToken() {
  if (!starting) starting = sessionToken().finally(() => { starting = null; });
  return starting;
}

async function checkoutData(path, token) {
  try {
    const data = await request('/checkout/' + path, token);
    if (data.policyVersion !== 2) throw new Error('Invalid checkout policy');
    return data;
  } catch (error) {
    if (error.response?.status === 401) await SecureStore.deleteItemAsync('guest.session');
    throw error;
  }
}

export async function guestZones(token) {
  const { zones } = await checkoutData('zones', token ?? await guestToken());
  if (!Array.isArray(zones)) throw new Error('Invalid delivery areas');
  return zones;
}

export async function guestMethods(token) {
  const { methods, reason } = await checkoutData('payment-methods', token ?? await guestToken());
  if (!Array.isArray(methods) || methods.some(m => !['cash-on-delivery', 'k-pay'].includes(m)) ||
      new Set(methods).size !== methods.length) throw new Error('Invalid payment settings');
  return { methods, reason };
}

export async function guestZone(address) {
  const zones = await guestZones();
  const zone = zones.find(z => typeof z?._id === 'string' && z._id.trim() &&
    z.city === address.city && z.township === address.township);
  if (!zone) throw new Error('Zone unavailable');
  return { policyVersion: 2, deliveryZone: zone._id };
}

export const pendingGuest = () => read('pending');
export const guestBusy = () => submitting;
export async function saveReceipt(data, attempt) {
  if (!data?.trackingToken || !validAttemptResponse({ success: true, data }, attempt)) throw new Error('Invalid receipt');
  const receipt = { ...attempt, orderId: data.orderId, trackingToken: data.trackingToken };
  delete receipt.token;
  await save('receipt.' + data.orderId, receipt);
  const ids = await read('receipts') || [];
  if (!ids.includes(data.orderId)) await save('receipts', [data.orderId, ...ids]);
  await save('pending', receipt);
  return receipt;
}

export async function settleGuest(data, attempt, session) {
  const outcome = guestOutcome(data, attempt);
  if (cart().session !== session || cart().owner !== null) return 'stale';
  if (outcome === 'accepted' || outcome === 'cancelled') {
    if (outcome === 'accepted' && cart().revision === attempt.revision) cart().clearCart();
    checkout().clearCheckoutData();
    await SecureStore.deleteItemAsync('guest.pending');
  }
  return outcome;
}

export async function submitGuest(draft, current, validation, checkStock) {
  if (submitting) return { kind: 'busy' };
  const snapshot = cart();
  const valid = () => current() && validation.current() && cart().owner === null &&
    cart().session === snapshot.session && checkout().checkoutData === draft;
  if (!valid() || !validReview(snapshot, draft) || draft.addressInfo.policyVersion !== 2) return { kind: 'review' };
  submitting = true;
  let marked = false;
  try {
    if (await pendingGuest()) return { kind: 'guestPending' };
    const result = await checkStock(snapshot, validation);
    if (result.kind !== 'unchanged') return result;
    validation.onValidated?.();
    const payload = { ...orderRequest(draft), recipient: draft.contactInfo };
    const token = await guestToken();
    const zones = await guestZones(token);
    if (!zones.some(z => z?._id === payload.deliveryZone && z.city === draft.addressInfo.city &&
      z.township === draft.addressInfo.township)) return { kind: 'zone' };
    // This is still before the order POST. A settings failure is safe to retry at Step 3.
    const payments = await guestMethods(token).catch(() => null);
    if (!valid()) return { kind: 'stale' };
    if (!payments?.methods.includes(payload.paymentMethod)) return { kind: 'method' };
    const quote = await request('/checkout/quote', token, payload);
    if (quote.subTotal !== payload.expectedTotal || !valid()) return { kind: 'review' };
    const attempt = { attemptId: payload.attemptId, token, revision: snapshot.revision,
      method: payload.paymentMethod, expectedTotal: payload.expectedTotal };
    await save('pending', attempt);
    if (!valid()) {
      await SecureStore.deleteItemAsync('guest.pending');
      return { kind: 'stale' };
    }
    marked = true;
    const data = await request('/orders', token, payload);
    const receipt = await saveReceipt(data, attempt);
    const outcome = await settleGuest(data, receipt, snapshot.session);
    if (outcome === 'accepted') return { kind: 'guestSuccess', orderId: data.orderId };
    return { kind: 'guestPending', redirect: data.kpay };
  } catch (error) {
    if (!marked && error.response?.data?.code === 'ZONE_UNAVAILABLE') return { kind: 'zone' };
    if (marked && [401, 422, 429].includes(error.response?.status) && error.response?.data?.success === false) {
      await SecureStore.deleteItemAsync('guest.pending');
      if (error.response.data.code === 'ZONE_UNAVAILABLE') return { kind: 'zone' };
      return { kind: error.response.data.code === 'PAYMENT_DISABLED' ? 'method' : 'rejected' };
    }
    return { kind: marked ? 'guestPending' : 'retry' };
  } finally { submitting = false; }
}

let resolving;
export function recoverGuest(session) {
  if (resolving) return resolving;
  resolving = (async () => {
    let attempt = await pendingGuest();
    if (!attempt || cart().owner !== null || cart().session !== session) return { kind: 'missing' };
    try {
      if (!attempt.orderId) {
        const data = await request('/checkout/attempt/' + encodeURIComponent(attempt.attemptId), attempt.token);
        attempt = await saveReceipt(data, attempt);
      }
      const data = await request('/orders/' + encodeURIComponent(attempt.orderId) + '/status', attempt.trackingToken);
      const kind = await settleGuest(data, attempt, session);
      return { kind, attempt };
    } catch { return { kind: 'unknown', attempt }; }
  })().finally(() => { resolving = null; });
  return resolving;
}

export async function forgetMissing(session) {
  if (resolving || submitting || cart().owner !== null || cart().session !== session) return false;
  const attempt = await pendingGuest();
  if (!attempt || attempt.orderId || cart().session !== session) return false;
  await SecureStore.deleteItemAsync('guest.pending');
  return true;
}

const ownsSession = session => cart().ready && cart().owner === null && cart().session === session;
const validId = id => typeof id === 'string' && /^[a-f\d]{24}$/.test(id);
export async function guestReceiptIds(session) {
  const ids = await read('receipts');
  return ownsSession(session) && Array.isArray(ids) ? [...new Set(ids.filter(validId))] : [];
}

// Reading history never settles a payment or changes the cart.
async function readOrder(id, session, kind, signal) {
  const current = () => ownsSession(session) && !signal?.aborted;
  if (!current() || !validId(id)) return null;
  const receipt = await read('receipt.' + id);
  if (receipt?.orderId !== id || !receipt.trackingToken || !current()) return null;
  const data = await request('/orders/' + id + '/' + kind, receipt.trackingToken, undefined, signal);
  if (!current() || data?.orderId !== id || data.paymentMethod !== receipt.method ||
      !['cash-on-delivery', 'k-pay'].includes(data.paymentMethod) ||
      !Number.isFinite(data.finalAmount) || data.finalAmount <= 0 || data.finalAmount !== receipt.expectedTotal ||
      !Number.isFinite(data.paidAmount) || data.paidAmount < 0 ||
      (data.createdAt != null && (typeof data.createdAt !== 'string' || !Number.isFinite(Date.parse(data.createdAt)))) ||
      (data.paymentReview != null && typeof data.paymentReview !== 'boolean') ||
      !['pending', 'confirmed', 'on-delivery', 'success', 'cancelled'].includes(data.status)) return null;
  return { ...data, outcome: guestOutcome(data, receipt) };
}

export const guestProgress = (id, session, signal) => readOrder(id, session, 'status', signal);

export async function guestHistory(session, signal, progress) {
  const ids = await guestReceiptIds(session);
  const rows = [];
  // Newest first. Limit concurrent requests even on devices with many receipts.
  for (let i = 0; i < ids.length; i += 4) {
    if (signal?.aborted || !ownsSession(session)) return [];
    const batch = await Promise.all(ids.slice(i, i + 4).map(async id => {
      const row = await guestProgress(id, session, signal).catch(() => null);
      return row ? { _id: id, status: row.status, createdAt: row.createdAt,
        missingDate: !row.createdAt, courier: row.deliveryPaymentType === 'pay_to_courier' }
        : { _id: id, unavailable: true };
    }));
    if (signal?.aborted || !ownsSession(session)) return [];
    rows.push(...batch);
    if (i + 4 < ids.length) progress?.(rows.slice());
  }
  const retained = new Set(await guestReceiptIds(session));
  return signal?.aborted ? [] : rows.filter(row => retained.has(row._id));
}

const optionalAmount = value => value == null || (Number.isFinite(value) && value >= 0);
function validLine(item) {
  return item && Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
    Number.isFinite(item.unitPrice) && item.unitPrice >= 0 &&
    (item.name == null || typeof item.name === 'string') &&
    (item.productCode == null || typeof item.productCode === 'string') &&
    (item.isDiscounted == null || typeof item.isDiscounted === 'boolean') &&
    (!item.isDiscounted || (Number.isFinite(item.discountPercentage) &&
      item.discountPercentage >= 0 && item.discountPercentage <= 100));
}

export async function guestDetail(id, session, signal) {
  if (!validId(id) || !(await guestReceiptIds(session)).includes(id)) return null;
  const data = await readOrder(id, session, 'detail', signal);
  if (data?.deliveryPaymentType !== 'pay_to_courier' || !Array.isArray(data.products) ||
      !data.products.every(validLine) ||
      ![data.subTotal, data.discount, data.tax, data.delivery?.totalWeight].every(optionalAmount) ||
      !(await guestReceiptIds(session)).includes(id) || signal?.aborted) return null;
  return { ...data, _id: id };
}

export async function forgetReceipt(id, session) {
  const ids = await guestReceiptIds(session);
  const active = await pendingGuest();
  if (!ownsSession(session) || submitting || resolving || !ids.includes(id) || active?.orderId === id) return false;
  await SecureStore.deleteItemAsync('guest.receipt.' + id);
  await save('receipts', ids.filter(value => value !== id));
  return true;
}
