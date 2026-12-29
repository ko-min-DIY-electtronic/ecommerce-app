import { guestStep } from './helpers/guestStep.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture, compileModule, light } from './helpers/cartFixture.mjs';
import * as checkout from '../utils/checkoutSubmission.mjs';
import * as outcomes from '../utils/guestCheckout.mjs';
import { reviewCart } from '../utils/checkoutReview.mjs';
import { orderSummary } from '../utils/orderDetail.mjs';
import { filterOrders, orderStatuses } from '../utils/orderHistory.mjs';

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
    (state.requests ??= []).push(url);
    if (url === '/session') return { token: 'key', expiresAt: '2099-01-01' };
    if (url.endsWith('/status') || url.endsWith('/detail')) {
      assert.equal(headers.Authorization, 'Bearer track');
      if (state.readOrder) return state.readOrder(url);
      return state.receipt;
    }
    assert.equal(headers.Authorization, 'Bearer key');
    if (url === '/checkout/zones') return { zones: state.zones ?? [zone], policyVersion: 2 };
    if (url === '/checkout/payment-methods') {
      if (state.paymentError) throw state.paymentError;
      return { methods: state.methods, reason: state.reason, policyVersion: 2 };
    }
    if (url === '/checkout/quote') return { subTotal: 1000 };
    if (url === '/orders') {
      if (state.rejected) throw { response: { status: 422, data: { success: false, code: state.rejected } } };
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
  assert.deepEqual((await guest.guestMethods()).methods, [COD]);
  state.methods = [KPAY];
  assert.equal((await submit(guest, app)).kind, 'method');
  assert.equal(state.posts, 0);
  state.methods = ['invalid'];
  await assert.rejects(guest.guestMethods());
  state.methods = [COD];
  assert.equal((await submit(guest, app)).kind, 'guestSuccess');
  assert.equal(state.posts, 1);
});

test('guest history loads summaries only, then opens one local purchase without resubmitting', async () => {
  const app = await basket(COD);
  const state = { methods: [COD], posts: 0 };
  const guest = client(app, state);
  await submit(guest, app);
  const { session } = app.cart();
  const createdAt = '2026-12-29T00:00:00Z';
  const products = [{ name: 'Fixture', quantity: 2, unitPrice: 500 }];
  state.readOrder = url => ({ ...state.receipt, createdAt, ...(url.endsWith('/detail') && { products }) });
  state.requests = [];
  assert.deepEqual(await guest.guestHistory(session), [
    { _id: orderId, status: 'pending', courier: true, createdAt, missingDate: false },
  ]);
  assert.equal(await guest.guestDetail('9'.repeat(24), session), null);
  const detail = await guest.guestDetail(orderId, session);
  assert.deepEqual(detail.products, products);
  assert.equal(detail._id, orderId);
  assert.deepEqual(state.requests, ['/orders/' + orderId + '/status', '/orders/' + orderId + '/detail']);
  assert.equal(state.posts, 1);
});

test('reading KBZPay receipts never settles, removes or retries a pending order', async () => {
  const app = await basket(KPAY);
  const state = { methods: [KPAY], posts: 0 };
  const guest = client(app, state);
  assert.equal((await submit(guest, app)).kind, 'guestPending');
  const { session } = app.cart();
  const pending = await guest.pendingGuest();
  assert.equal(await guest.forgetReceipt(orderId, session), false);
  const products = [{ name: 'Discount already applied', quantity: 2, unitPrice: 500, isDiscounted: false }];
  for (const [status, paidAmount, paymentReview, verified] of [
    ['pending', 0, false, false], ['pending', 1000, false, false], ['confirmed', 900, false, false],
    ['confirmed', 1000, true, false], ['cancelled', 1000, false, false],
    ['confirmed', 1000, false, true], ['on-delivery', 1000, false, true], ['success', 1000, false, true],
  ]) {
    state.readOrder = () => ({ ...state.receipt, status, paidAmount, paymentReview, products, subTotal: 1000 });
    const detail = await guest.guestDetail(orderId, session);
    const payment = outcomes.guestPayment(detail);
    assert.equal(payment.verified, verified);
    if (paymentReview) assert.equal(payment.message, 'ဆိုင်မှ ပြန်စစ်ရန်');
    if (status === 'cancelled') assert.equal(payment.message, 'ပယ်ဖျက်ပြီး');
    assert.equal(orderSummary(detail).shipping, null);
    assert.equal(orderSummary(detail).total, 1000);
    assert.equal(app.cart().items.length, 1);
    assert.deepEqual(await guest.pendingGuest(), pending);
  }
  assert.equal(state.posts, 1);
});

test('history deduplicates IDs, limits reads, isolates timeouts and supports all six filters', async () => {
  const app = await basket(COD);
  const state = { methods: [COD], posts: 0 };
  const guest = client(app, state);
  await submit(guest, app);
  const ids = Array.from({ length: 11 }, (_, i) => i.toString(16).repeat(24));
  const prior = JSON.parse(state.secure.get('guest.receipt.' + orderId));
  state.secure.set('guest.receipts', JSON.stringify([...ids, orderId, 'bad-id', null]));
  for (const id of ids) state.secure.set('guest.receipt.' + id, JSON.stringify({ ...prior, orderId: id }));
  let peak = 0, active = 0;
  state.requests = [];
  state.readOrder = async url => {
    const id = url.split('/')[2];
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    if (id === ids[0]) throw Error('timeout');
    return { ...state.receipt, orderId: id, status: orderStatuses[ids.indexOf(id) % 5][0] };
  };
  const rows = await guest.guestHistory(app.cart().session);
  assert.ok(peak <= 4);
  assert.equal(state.requests.length, 11);
  assert.ok(state.requests.every(url => url.endsWith('/status')));
  assert.equal(rows[0].unavailable, true);
  assert.deepEqual(filterOrders(rows, 'all').map(r => r._id), ids);
  for (const [status] of orderStatuses) assert.equal(filterOrders(rows, status).length, 2);
  assert.deepEqual(await guest.guestReceiptIds(app.cart().session), ids);
});

test('late guest details cannot follow login, logout, removal or navigation', async () => {
  for (const action of ['login', 'logout', 'remove', 'back']) {
    const app = await basket(COD);
    const state = { methods: [COD], posts: 0 };
    const guest = client(app, state);
    await submit(guest, app);
    const { session } = app.cart();
    const controller = new AbortController();
    const started = Promise.withResolvers();
    const result = Promise.withResolvers();
    state.readOrder = () => { started.resolve(); return result.promise; };
    const read = guest.guestDetail(orderId, session, controller.signal);
    await started.promise;
    if (action === 'back') controller.abort();
    if (action === 'remove') assert.ok(await guest.forgetReceipt(orderId, session));
    if (action === 'login' || action === 'logout') await app.login('other');
    if (action === 'logout') await app.logout();
    result.resolve({ ...state.receipt, products: [] });
    assert.equal(await read, null);
    assert.equal(state.posts, 1);
  }
});

test('malformed, mismatched, unavailable and offline details preserve the receipt for retry', async () => {
  const app = await basket(COD);
  const state = { methods: [COD], posts: 0 };
  const guest = client(app, state);
  await submit(guest, app);
  const read = () => guest.guestDetail(orderId, app.cart().session);
  const data = { ...state.receipt, products: [{ quantity: 1, unitPrice: 1000 }] };
  for (const override of [{ orderId: '2'.repeat(24) }, { finalAmount: 1 }, { paymentMethod: KPAY },
    { products: null }, { products: [{ name: {} }] }, { products: [{ quantity: 1, unitPrice: {} }] },
    { status: 'unexpected' }, { deliveryPaymentType: 'legacy' }, { paidAmount: -1 }]) {
    state.readOrder = () => ({ ...data, ...override });
    assert.equal(await read(), null);
  }
  for (const error of [Error('network'), { response: { status: 404 } }]) {
    state.readOrder = () => { throw error; };
    await assert.rejects(read);
    assert.deepEqual(await guest.guestReceiptIds(app.cart().session), [orderId]);
  }
  state.readOrder = () => data;
  assert.equal((await read())._id, orderId);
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

for (const method of [COD, KPAY]) {
  test('Step 1 through review and mock ' + method + ' uses verified guest contact and goods only', async () => {
    const app = await fixture();
    app.cart().addItem(light, 1);
    await app.flushCart();
    const state = { methods: [method], posts: 0 };
    const guest = client(app, state);
    const step = guestStep(app, guest, { data: [zone] });
    step.fill();
    const next = step.render().action;
    await Promise.all(Array.from({ length: 10 }, () => next.onPress()));
    assert.deepEqual(step.paths, ['/checkout-step2']);
    const draft = app.checkout().checkoutData;
    assert.deepEqual(draft.contactInfo, { name: 'Guest', phoneNumber: '09000000000' });
    assert.equal(draft.addressInfo.fullAddress, 'Road');
    assert.equal(draft.addressInfo.addressType, 'guest');
    assert.equal(draft.addressInfo.deliveryZone, 'z');
    const review = reviewCart(app.cart().items, draft.addressInfo);
    assert.equal(review.orderSummary.grandTotal, 1000);
    assert.equal(review.orderSummary.shippingFee, undefined);
    app.checkout().setReview(review, app.cart().revision);
    app.checkout().setPaymentMethod(method);
    const result = await submit(guest, app);
    assert.equal(result.kind, method === COD ? 'guestSuccess' : 'guestPending');
    assert.equal(state.posts, 1);
    if (method === COD) assert.equal(app.checkout().checkoutData.contactInfo, null);
  });
}

test('offline retry retains typed data, then validation blocks incomplete and removed zones', async () => {
  const app = await fixture();
  let retries = 0;
  const query = { isError: true, refetch: () => { retries++; } };
  const guest = client(app, { methods: [COD], zones: [null, { ...zone, _id: '' }] });
  const step = guestStep(app, guest, query);
  const offline = step.render();
  assert.ok(offline.action.disabled);
  offline.form.onChange('name', 'Guest');
  offline.presses[0].onPress();
  Object.assign(query, { data: [zone], isError: false });
  assert.equal(step.render().form.values.name, 'Guest');
  await step.render().action.onPress();
  assert.ok(step.render().form.errors.phone);
  step.fill();
  await step.render().action.onPress();
  assert.equal(retries, 2);
  assert.equal(step.render().modal.visible, true);
  assert.deepEqual(step.paths, []);
  assert.equal(app.checkout().checkoutData.addressInfo, null);
  assert.equal(step.render().form.values.fullAddress, ' Road ');
});

test('Step 2 back restores fields, editing the address revalidates and resets review', async () => {
  const app = await fixture();
  const guest = client(app, { methods: [COD] });
  const step = guestStep(app, guest, { data: [zone] });
  step.fill();
  await step.render().action.onPress();
  step.blur();
  app.checkout().setPaymentMethod(COD);
  const back = guestStep(app, guest, { data: [zone] });
  const { form } = back.render();
  assert.deepEqual(form.values, {
    name: 'Guest', phone: '09000000000', city: 'X', township: 'Y', fullAddress: 'Road',
  });
  form.onChange('fullAddress', 'New road');
  await back.render().action.onPress();
  assert.equal(app.checkout().checkoutData.addressInfo.fullAddress, 'New road');
  assert.equal(app.checkout().checkoutData.paymentInfo, null);
  await app.login('member');
  assert.equal(app.checkout().checkoutData.contactInfo, null);
  const query = {};
  const registered = guestStep(app, guest, query).render();
  assert.equal(registered.form, undefined);
  assert.equal(query.enabled, false);
  assert.ok(registered.presses.length);
  await app.logout();
  assert.equal(guestStep(app, guest, { data: [zone] }).render().form.values.name, '');
});

test('late zone response after leaving Step 1 or logging in cannot submit the guest draft', async () => {
  for (const login of [false, true]) {
    const app = await fixture();
    let resolve;
    const guestZone = () => new Promise(done => { resolve = done; });
    const step = guestStep(app, { guestZone }, { data: [zone] });
    step.fill();
    const start = step.render();
    const call = start.action.onPress();
    if (login) {
      await app.login('member');
      assert.notEqual(step.render().key, start.key);
    } else step.blur();
    resolve({ policyVersion: 2, deliveryZone: 'z' });
    await call;
    assert.deepEqual(step.paths, []);
    assert.equal(app.checkout().checkoutData.contactInfo, null);
  }
});

test('guest contact, address and goods-only review do not read failed payment settings', async () => {
  const app = await fixture();
  app.cart().addItem(light, 1);
  const state = { paymentError: { response: { status: 503, data: { code: 'SETTINGS_UNAVAILABLE' } } } };
  const guest = client(app, state);
  const step = guestStep(app, guest, { data: await guest.guestZones() });
  step.fill();
  await step.render().action.onPress();
  assert.deepEqual(step.paths, ['/checkout-step2']);
  const address = app.checkout().checkoutData.addressInfo;
  const review = reviewCart(app.cart().items, address);
  assert.equal(review.orderSummary.grandTotal, 1000);
  assert.deepEqual(state.requests, ['/session', '/checkout/zones', '/checkout/zones']);
  await assert.rejects(guest.guestMethods(), e => e.response?.status === 503);
  Object.assign(state, { paymentError: null, methods: [], reason: 'ALL_DISABLED' });
  assert.equal((await guest.guestMethods()).reason, 'ALL_DISABLED');
  state.reason = 'KPAY_UNAVAILABLE';
  assert.equal((await guest.guestMethods()).reason, 'KPAY_UNAVAILABLE');
  Object.assign(state, { methods: [COD], reason: undefined });
  assert.deepEqual((await guest.guestMethods()).methods, [COD]);
  assert.deepEqual(state.requests.slice(3), Array(4).fill('/checkout/payment-methods'));
  assert.equal(app.checkout().checkoutData.addressInfo, address);
  assert.equal(app.cart().items.length, 1);
});

test('last-minute payment failures return to methods, area failures to address, without pending orders', async () => {
  for (const [problem, expected, posted] of [
    [{ paymentError: new Error('timeout') }, 'method', false],
    [{ zones: [] }, 'zone', false],
    [{ rejected: 'PAYMENT_DISABLED' }, 'method', true],
    [{ rejected: 'ZONE_UNAVAILABLE' }, 'zone', true],
  ]) {
    const app = await basket(COD);
    const state = { methods: [COD], ...problem };
    const guest = client(app, state);
    assert.equal((await submit(guest, app)).kind, expected);
    assert.equal(state.requests.includes('/orders'), posted);
    assert.equal(await guest.pendingGuest(), null);
    assert.equal(app.cart().items.length, 1);
    assert.equal(app.checkout().checkoutData.addressInfo.fullAddress, 'Road');
  }
});
