import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture, compileModule, light } from './helpers/cartFixture.mjs';
import * as checkout from '../utils/checkoutSubmission.mjs';
import * as outcomes from '../utils/guestCheckout.mjs';
import { reviewCart } from '../utils/checkoutReview.mjs';

const guestModule = compileModule('services/order/guest.js');
const { COD, KPAY } = checkout;
const zone = { city: 'X', township: 'Y', _id: 'z' };
const address = { ...zone, fullAddress: 'Road', deliveryZone: zone._id, policyVersion: 2 };
const orderId = '1'.repeat(24);

function client(app, state) {
  const db = state.secure ??= new Map();
  const secure = { getItemAsync: async k => db.get(k), deleteItemAsync: async k => db.delete(k),
    setItemAsync: async (k, value) => db.set(k, value) };
  async function api({ url, data, headers }) {
    if (url === '/session') return { token: 'key', expiresAt: '2099-01-01' };
    if (url.endsWith('/status')) {
      assert.equal(headers.Authorization, 'Bearer track');
      return state.receipt;
    }
    assert.equal(headers.Authorization, 'Bearer key');
    if (url === '/checkout/options') return { zones: [zone], methods: state.methods, policyVersion: 2 };
    if (url === '/checkout/quote') return { subTotal: 1000 };
    if (url === '/orders') {
      state.posts++;
      assert.equal(data.recipient.name, 'Guest');
      assert.equal(data.paidAmount, undefined);
      assert.equal(data.expectedTotal, 1000);
      state.receipt = { orderId, trackingToken: 'track', paymentMethod: data.paymentMethod, policyVersion: 2,
        finalAmount: 1000, deliveryPaymentType: 'pay_to_courier', status: 'pending', paidAmount: 0 };
      state.id = data.attemptId;
      if (state.timeout) throw Error('reply lost');
      return state.receipt;
    }
    if (url === '/checkout/attempt/' + state.id) return state.receipt;
    throw Error('Unexpected endpoint ' + url);
  }
  return guestModule({
    'expo-secure-store': secure, axios: { create: () => ({ request: async r => ({ data: { success: true, data: await api(r) } }) }) },
    '../api': { defaults: { baseURL: 'https://mock.invalid' } },
    '../../store/cartStore': app, '../../store/checkoutStore': app,
    '../../utils/checkoutSubmission.mjs': checkout, '../../utils/guestCheckout.mjs': outcomes,
  });
}

const current = () => true;
const submit = (guest, app) => guest.submitGuest(app.checkout().checkoutData, current,
  { current }, async () => ({ kind: 'unchanged' }));
async function basket(method) {
  const app = await fixture();
  app.cart().addItem(light, 1);
  await app.flushCart();
  app.checkout().setContactInfo({ name: 'Guest', phoneNumber: '09000000000' });
  app.checkout().setAddressInfo(address);
  app.checkout().setReview(reviewCart(app.cart().items, address), app.cart().revision);
  app.checkout().setPaymentMethod(method);
  return app;
}

for (const cod of [false, true]) for (const kpay of [false, true]) {
  const methods = [cod && COD, kpay && KPAY].filter(Boolean);
  test('app registered switches ' + [cod,kpay], async () => {
    const profile = async () => ({ success: true, data: { user: { _id: 'u', isBanned: false } } });
    const settings = async () => ({ status: 'success', data: [{ name: 'cod', value: cod }, { name: 'kpay', value: kpay }] });
    assert.deepEqual((await checkout.paymentOptions('u', profile, settings)).methods, methods);
  });
  test('app guest switches ' + [cod,kpay] + ' and ten taps', async () => {
    for (const method of [COD, KPAY]) {
      const app = await basket(method);
      const state = { methods, posts: 0 };
      const guest = client(app, state);
      const [result] = await Promise.all(Array.from({ length: 10 }, () => submit(guest, app)));
      assert.equal(result.kind, !methods.includes(method) ? 'method' : method === COD ? 'guestSuccess' : 'guestPending');
      assert.equal(state.posts, Number(methods.includes(method)));
      assert.equal(app.cart().items.length, method === COD && cod ? 0 : 1);
    }
  });
}

test('unavailable provider, malformed switch and switch change after choosing a method', async () => {
  const profile = async () => ({ success: true, data: { user: { _id: 'u', isBanned: false } } });
  const cod = { name: 'cod', value: true };
  const kpay = { name: 'kpay', value: true };
  const settings = async () => ({ status: 'success', kpayAvailable: false, data: [cod, kpay] });
  assert.deepEqual((await checkout.paymentOptions('u', profile, settings)).methods, [COD]);
  await assert.rejects(checkout.paymentOptions('u', profile, async () => ({ status: 'success', data: [cod, cod, kpay] })));
  const app = await basket(COD);
  const state = { methods: [COD], posts: 0 };
  const guest = client(app, state);
  assert.deepEqual((await guest.guestOptions()).methods, [COD]);
  state.methods = [KPAY];
  assert.equal((await submit(guest, app)).kind, 'method');
  assert.equal(state.posts, 0);
  state.methods = ['invalid'];
  await assert.rejects(guest.guestOptions());
  state.methods = [COD];
  assert.equal((await submit(guest, app)).kind, 'guestSuccess');
  assert.equal(state.posts, 1);
});

test('lost KBZ response, restart, pending, paid, scoped progress and removal', async () => {
  const state = { methods: [KPAY], timeout: true, posts: 0 };
  const app = await basket(KPAY);
  assert.equal((await submit(client(app, state), app)).kind, 'guestPending');
  const next = await fixture(app.db);
  const guest = client(next, state);
  const session = next.cart().session;
  assert.equal((await guest.recoverGuest(session)).kind, 'pending');
  assert.equal(next.cart().items.length, 1);
  Object.assign(state.receipt, { status: 'confirmed', paidAmount: 1000 });
  assert.equal((await guest.recoverGuest(session)).kind, 'accepted');
  assert.equal(next.cart().items.length, 0);
  assert.deepEqual(await guest.guestReceiptIds(session), [orderId]);
  assert.equal((await guest.guestProgress(orderId, session)).outcome, 'accepted');
  assert.equal(await guest.guestProgress(orderId, session + 1), null);
  assert.ok(await guest.forgetReceipt(orderId, session));
  assert.deepEqual(await guest.guestReceiptIds(session), []);
  assert.equal(state.posts, 1);
});
