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

async function request(path, key, body) {
  const response = await client.request({ url: path, headers: key ? { Authorization: 'Bearer ' + key } : {},
    method: body ? 'POST' : 'GET', data: body });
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
export async function guestReceiptIds(session) {
  const ids = await read('receipts');
  return ownsSession(session) && Array.isArray(ids) ? ids.filter(id => /^[a-f\d]{24}$/.test(id)) : [];
}

export async function guestProgress(id, session) {
  if (!ownsSession(session) || !/^[a-f\d]{24}$/.test(id)) return null;
  const receipt = await read('receipt.' + id);
  if (receipt?.orderId !== id || !receipt.trackingToken || !ownsSession(session)) return null;
  const data = await request('/orders/' + id + '/status', receipt.trackingToken);
  if (!ownsSession(session) || data?.orderId !== id || data.paymentMethod !== receipt.method ||
      data.finalAmount !== receipt.expectedTotal) return null;
  return { ...data, outcome: guestOutcome(data, receipt) };
}

export async function forgetReceipt(id, session) {
  const ids = await guestReceiptIds(session);
  const active = await pendingGuest();
  if (!ownsSession(session) || submitting || resolving || !ids.includes(id)) return false;
  if (active?.orderId === id) await SecureStore.deleteItemAsync('guest.pending');
  await SecureStore.deleteItemAsync('guest.receipt.' + id);
  await save('receipts', ids.filter(value => value !== id));
  return true;
}
