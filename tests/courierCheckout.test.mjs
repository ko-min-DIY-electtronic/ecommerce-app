import { orderSummary } from '../utils/orderDetail.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, light, compileModule } from './helpers/cartFixture.mjs';
import { resolveDelivery } from '../utils/checkoutDelivery.mjs';
import { reviewCart } from '../utils/checkoutReview.mjs';
import { createSubmission, validAttemptResponse, COD, KPAY } from '../utils/checkoutSubmission.mjs';
import { paymentStatus } from '../utils/paymentStatus.mjs';

const address = { _id: 'a', city: 'Y', township: 'T', address: 'Street' };
const info = { addressId: 'a', fullAddress: 'Street', city: 'Y', township: 'T',
  deliveryZone: 'zone', policyVersion: 2, checkedAt: Date.now() };
const policy = { mode: 'pay_to_courier', policyVersion: 2 };
const zone = { _id: 'zone', city: 'Y', township: 'T', reachable: true };
const order = { orderId: 'ord', deliveryPaymentType: policy.mode, policyVersion: 2,
  finalAmount: 6300, paymentMethod: COD, status: 'confirmed' };

test('zone check requires active policy and exact town, never lists rates for courier', async () => {
  const match = (config, row) => compileModule('services/delivery/getDeliveryZone.ts')({
    '../api': { get: async path => ({ data: path.endsWith('/policy')
      ? { success: true, data: config } : { status: 'success', data: row } }) },
  }).getDeliveryZone;
  for (const row of [zone, { ...zone, deliveryFee: 3000, additionalWeightCharge: 1000 }]) {
    const result = await resolveDelivery(address, match(policy, row), assert.fail);
    assert.deepEqual(Object.keys(result).sort(), ['checkedAt', 'deliveryZone', 'policyVersion']);
  }
  for (const row of [{ ...zone, reachable: false }, { ...zone, township: 'X' }, null]) {
    await assert.rejects(resolveDelivery(address, match(policy, row), assert.fail));
  }
  await assert.rejects(resolveDelivery(address, match({ mode: 'paused' }, zone), assert.fail));
});

test('no weight bands or historical fees in a courier review', () => {
  for (const unitWeight of [1.99, 2, 2.01, 3, 3.01, 10]) {
    const review = reviewCart([{ price: 50000, quantity: 1, unitWeight }],
      { ...info, deliveryFee: 3000, additionalWeightCharge: 1000 });
    assert.deepEqual(review.orderSummary, { subtotal: 50000, grandTotal: 50000, totalWeight: unitWeight });
  }
});

async function setup(overrides = {}) {
  const app = await fixture();
  await app.login('A');
  app.cart().addItem(light, 7);
  app.checkout().setContactInfo({ name: 'A' });
  app.checkout().setAddressInfo(info);
  app.checkout().setReview(reviewCart(app.cart().items, info), app.cart().revision);
  app.checkout().setPaymentMethod(COD);
  const posts = [];
  const flow = createSubmission({ cart: app.cart, checkout: app.checkout,
    options: async () => ({ methods: [COD], addresses: [address] }),
    stock: async () => ({ kind: 'unchanged' }), rates: async () => info,
    post: async payload => { posts.push(payload); return { success: true, data: order }; },
    ...overrides });
  return { app, posts, submit: () => flow.submit(app.checkout().checkoutData, 'A') };
}

test('10 taps submit one merchandise-only request with one saved reference', async () => {
  const { app, submit, posts } = await setup();
  await Promise.all(Array.from({ length: 10 }, submit));
  assert.equal(posts.length, 1);
  assert.match(posts[0].attemptId, /^[a-zA-Z0-9_-]{12,96}$/);
  assert.deepEqual(posts[0], { addressId: 'a', address: 'Street', deliveryZone: 'zone',
    attemptId: app.checkout().checkoutData.attempt.attemptId, platform: 'ecommerce', paymentMethod: COD,
    products: [{ stockId: '1', quantity: 7 }], policyVersion: 2, expectedTotal: 6300 });
});

test('even fresh reviews stop at policy change, network failure or disabled zone', async () => {
  for (const rates of [async () => ({ ...info, policyVersion: 1 }),
    async () => { throw Error('Zone unavailable'); }, async () => { throw Error('offline'); }]) {
    const { app, posts, submit } = await setup({ rates });
    assert.ok(['review', 'retry'].includes((await submit()).kind));
    assert.equal(posts.length, 0);
    assert.equal(app.cart().items.length, 1);
  }
});

test('timeout persists attempt across restart, no second POST, update refusal unlocks', async () => {
  const { app, submit } = await setup({ post: async () => { throw Error('timeout'); } });
  assert.equal((await submit()).kind, 'unknown');
  assert.equal((await submit()).kind, 'pending');
  const restored = await fixture(app.db);
  const { attempt } = restored.checkout().checkoutData;
  assert.equal(attempt.attemptId, app.checkout().checkoutData.attempt.attemptId);
  assert.ok(validAttemptResponse({ success: true, data: order }, attempt));
  assert.ok(!validAttemptResponse({ success: true, data: { ...order, finalAmount: 6400 } }, attempt));
  const next = await setup({ post: async () => { throw Object.assign(Error(), {
    response: { status: 422, data: { code: 'CHECKOUT_UPDATE_REQUIRED' } },
  }); } });
  assert.equal((await next.submit()).kind, 'update');
  assert.ok(!next.app.checkout().checkoutData.attempt);
  assert.equal(next.app.cart().items.length, 1);
});

test('courier KBZPay receipt needs exact paid amount', () => {
  for (const paidAmount of [0, 6300, 10300]) {
    const data = { ...order, _id: 'ord', userId: 'A', paymentMethod: KPAY, paidAmount,
      kbz_trade_status: 'PAY_SUCCESS' };
    assert.equal(paymentStatus({ success: true, data }, { owner: 'A', orderId: 'ord', method: KPAY }),
      paidAmount === 6300 ? 'confirmed' : 'unknown');
  }
});

test('history uses the purchase policy, never current shipping rates or retail prices', () => {
  const previous = { subTotal: 50000, finalAmount: 54000, delivery: {
    baseDeliveryFee: 3000, additionalWeightCharge: 1000, calculatedDeliveryFee: 4000 } };
  const legacy = orderSummary(previous);
  assert.deepEqual([legacy.total, legacy.shipping, legacy.extra], [54000, 3000, 1000]);
  const current = orderSummary({ ...previous, ...order, products: [{ quantity: 7, unitPrice: 900 }],
    paidAmount: 0, subTotal: 6300 });
  assert.deepEqual([current.courier, current.total, current.shipping, current.extra, current.showLineTotals],
    [true, 6300, null, 0, true]);
});

test('mobile redirects encode provider fields and reject incomplete payment data', () => {
  const { checkoutRedirectUrl } = compileModule('utils/storefrontPayment.ts')({});
  const mock = { appid: 'mock', merch_code: 'shop', nonce_str: 'test', prepay_id: 'abc',
    timestamp: '123456', sign: 'mock+test&field' };
  const redirect = new URL(checkoutRedirectUrl(mock));
  assert.equal(redirect.searchParams.get('sign'), mock.sign);
  assert.equal(redirect.searchParams.size, 6);
  assert.equal(checkoutRedirectUrl({ ...mock, sign: '' }), null);
});
