import test from 'node:test';
import assert from 'node:assert/strict';
import { compileModule, fixture, light } from './helpers/cartFixture.mjs';
import { createAddition } from '../utils/liveAddition.mjs';
import { reviewCart } from '../utils/checkoutReview.mjs';
import { validateCart } from '../utils/stockReview.mjs';
import { createSubmission, COD, KPAY } from '../utils/checkoutSubmission.mjs';
import { paymentStatus } from '../utils/paymentStatus.mjs';

const address = { _id: 'a', city: 'Y', township: 'T', address: 'Street' };
const delivery = {
  addressId: 'a', city: 'Y', township: 'T', fullAddress: 'Street', deliveryZone: 'zone',
  deliveryFee: 2000, additionalWeightCharge: 500, checkedAt: 1,
};

test('delivery bands immediately below, at and above each whole kg', () => {
  for (const [unitWeight, steps] of [[1.99, 0], [2, 0], [2.01, 1], [3, 1], [3.01, 2]]) {
    const result = reviewCart([{ ...light, unitWeight, price: 1000, quantity: 1 }], delivery);
    assert.equal(result.orderSummary.overweightCharge, steps * 500);
  }
});

for (const method of [COD, KPAY]) {
  test(method + ' from guest basket to verified receipt after restart', async () => {
    const guest = await fixture();
    const product = { ...light, _id: light.id, stockQuantity: 9, onSale: true };
    let reads = 0;
    const lookup = async () => {
      reads++;
      return { success: true, data: { data: { data: product } } };
    };
    const addition = createAddition({ getCart: guest.cart, lookup, confirm: () => true });
    for (const count of [2, 5]) assert.equal(await addition.add(product, count), 'added');
    await guest.flushCart();
    const app = await fixture(guest.db);
    await app.login('A');
    await app.flushCart();
    assert.equal(app.cart().items[0].quantity, 7);
    const stock = (cart, options) => validateCart(cart, lookup, options);
    assert.equal((await stock(app.cart())).kind, 'unchanged');
    app.checkout().setContactInfo({ name: 'Test' });
    app.checkout().setAddressInfo(delivery);
    app.checkout().setReview(reviewCart(app.cart().items, delivery), app.cart().revision);
    app.checkout().setPaymentMethod(method);
    const posts = [];
    const flow = createSubmission({
      cart: app.cart, checkout: app.checkout, stock, rates: async () => delivery,
      options: async () => ({ methods: [method], addresses: [address] }),
      post: async payload => {
        posts.push(payload);
        return { success: true, data: { orderId: 'order', finalAmount: 8300, status: 'pending' } };
      },
    });
    await Promise.all(Array.from({ length: 10 }, () => flow.submit(app.checkout().checkoutData, 'A')));
    assert.equal(reads, 4);
    assert.equal(posts.length, 1);
    assert.equal(posts[0].finalAmount, 8300);
    const restored = await fixture(app.db);
    assert.ok(restored.hasPendingOrder());
    const { session, owner } = restored.cart();
    const reference = { session, owner, orderId: 'order', method };
    const receipt = { _id: 'order', paymentMethod: method, userId: 'A', status: 'confirmed',
      ...(method === KPAY && { kbz_trade_status: 'PAY_SUCCESS' }) };
    assert.equal(paymentStatus({ success: true, data: { ...receipt, userId: 'B' } }, reference), 'unknown');
    assert.equal(restored.cart().getTotalItems(), 7);
    assert.equal(paymentStatus({ success: true, data: receipt }, reference), 'confirmed');
    assert.equal(restored.finishOrder('order', session), true);
    assert.equal(restored.finishOrder('order', session), false);
    assert.equal(restored.cart().getTotalItems(), 0);
    await restored.logout();
    await restored.login('B');
    assert.equal(restored.hasPendingOrder(), false);
    assert.equal(restored.checkout().checkoutData.addressInfo, null);
  });
}

test('both native payment callback schemes preserve native routing on warm and cold launches', () => {
  const payment = compileModule('utils/storefrontPayment.ts')({});
  const route = origin => compileModule('app/+native-intent.ts')({
    '../utils/storefrontConfig': { storefrontOrigin: origin },
    '../utils/storefrontPayment': payment,
  }).redirectSystemPath;
  for (const scheme of ['komin-diy', 'komin-diy-store']) {
    for (const initial of [false, true]) {
      const path = scheme + '://payment_result';
      assert.equal(route(null)({ path, initial }), path);
      assert.equal(route('https://shop.example')({ path, initial }), '/web-store?paymentReturn=1');
    }
  }
});

test('home tags ignore malformed server payloads and invalid section names', async () => {
  for (const data of [null, {}, 7, [null, {}, ' ', 'tools']]) {
    const getTags = compileModule('services/products/getTags.js')({
      '../api': { get: async () => ({ data: { data } }) },
    }).default;
    assert.deepEqual((await getTags()).data, Array.isArray(data) ? ['tools'] : []);
  }
});

for (const name of ['updateUsername', 'updatePhoneNumber']) {
  test(name + ' only persists a validated response for the original session', async () => {
    const app = await fixture();
    await app.login('A');
    const auth = app.useAuthStore.getState;
    const user = { _id: 'A', userName: 'Sample', phoneNumber: 'mock', isVerified: true };
    const patch = async () => ({ data: { success: true, data: { user } } });
    const api = { patch };
    const update = compileModule('services/user/' + name + '.ts')({
      '../api': api, '../../store/authStore': app, '../../store/cartStore': app,
    })[name];
    await update('mock');
    const key = name === 'updateUsername' ? 'userName' : 'phoneNumber';
    assert.equal(auth().user[key], user[key]);
    assert.equal((await fixture(app.db)).useAuthStore.getState().user[key], user[key]);
    api.patch = async () => { throw Error('offline'); };
    await assert.rejects(update('mock'), /offline/);
    api.patch = async () => ({ data: { success: true, data: { user: { ...user, _id: 'B' } } } });
    await assert.rejects(update('mock'), /stale/);
    api.patch = async () => {
      await app.logout();
      await app.login('B');
      return patch();
    };
    await assert.rejects(update('mock'), /stale/);
    assert.deepEqual(auth().user, { _id: 'B' });
    assert.deepEqual((await fixture(app.db)).useAuthStore.getState().user, { _id: 'B' });
  });
}

test('signup, OTP, reset, login and password change use the expected mock endpoints', async () => {
  const calls = [];
  const api = { post: async (path, body) => {
    calls.push([path.split('/').at(-1), body]);
    if (body.password === 'wrong') throw Error('invalid');
    return { data: { success: true, data: { user: { _id: 'A' }, token: 'mock' } } };
  } };
  const service = path => compileModule('services/' + path + '.ts')({
    '../api': api, 'react-native-toast-message': { show() {} },
  });
  const phoneNumber = 'mock', password = 'example', otpCode = 'fixture';
  const auth = name => service('auth/' + name).default;
  assert.equal((await auth('signUp')({ phoneNumber, userName: 'Test', password, confirmPassword: password })).success, true);
  assert.equal((await auth('vertifyOTP')({ phoneNumber, otpCode })).success, true);
  assert.equal((await auth('login')({ phoneNumber, password: 'wrong' })).success, false);
  assert.equal((await auth('forgotPassword')({ phoneNumber })).success, true);
  const reset = await auth('resetPassword')({ phoneNumber, otpCode, newPassword: password, confirmPassword: password });
  assert.equal(reset.success, true);
  const result = await auth('login')({ phoneNumber, password });
  const app = await fixture();
  const { user, token } = result.data.data;
  await app.useAuthStore.getState().login(user, token);
  assert.equal(app.cart().owner, user._id);
  const proof = await service('user/verifyPassword').verifyPassword(phoneNumber, password);
  await service('user/updatePassword').updatePassword(proof.data.token, 'changed');
  await service('user/requestPhoneChangeOTP').requestPhoneChangeOTP('replacement');
  assert.deepEqual(calls.map(([name]) => name), ['signup', 'verify-otp', 'login', 'forgot-password',
    'reset-password', 'login', 'confirm-old-password', 'update-password', 'request-phone-change-otp']);
  assert.equal(calls[7][1].passwordChangeToken, proof.data.token);
  assert.equal(calls[8][1].newPhoneNumber, 'replacement');
});

test('address create, edit and delete operate on the selected mock address', async () => {
  const calls = [];
  const api = {};
  for (const method of ['post', 'patch', 'delete']) {
    api[method] = async (path, body) => {
      calls.push([method, path]);
      return { data: { data: { ...body, _id: 'a' } } };
    };
  }
  const service = name => compileModule('services/user/' + name + '.ts')({
    '../api': api, 'react-native-toast-message': { show() {} },
  }).default;
  const saved = await service('addAddress')(address);
  const edited = await service('updateAddress')(saved.data._id, { ...address, township: 'T2' });
  assert.equal(edited.data.township, 'T2');
  assert.equal((await service('deleteAddress')(edited.data._id)).success, true);
  assert.deepEqual(calls, [['post', '/api/v1/addresses'], ['patch', '/api/v1/addresses/a'],
    ['delete', '/api/v1/addresses/a']]);
});
