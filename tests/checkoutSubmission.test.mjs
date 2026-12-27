import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, light } from './helpers/cartFixture.mjs';
import { reviewCart } from '../utils/checkoutReview.mjs';
import { createSubmission, paymentOptions, COD, KPAY } from '../utils/checkoutSubmission.mjs';
import { paymentStatus, pollPayment } from '../utils/paymentStatus.mjs';

const address = { _id: 'a', city: 'Y', township: 'T', address: 'Street' };
const delivery = {
  addressId: 'a', city: 'Y', township: 'T', fullAddress: 'Street', deliveryZone: 'zone',
  deliveryFee: 2000, additionalWeightCharge: 500, checkedAt: 1,
};
const options = async () => ({ methods: [COD, KPAY], addresses: [address] });
const rates = async () => delivery;
const response = { success: true, data: {
  orderId: 'ord', finalAmount: 6500, status: 'pending', kpay: { sign: 'transient-only' },
} };

async function setup(method = COD) {
  const app = await fixture();
  await app.login('A');
  app.cart().addItem(light, 5);
  app.checkout().setContactInfo({ name: 'Buyer' });
  app.checkout().setAddressInfo(delivery);
  app.checkout().setReview(reviewCart(app.cart().items, delivery), app.cart().revision);
  app.checkout().setPaymentMethod(method);
  const posts = [];
  const flow = overrides => createSubmission({
    cart: app.cart, checkout: app.checkout, rates, options,
    stock: async () => ({ kind: 'unchanged' }),
    post: async payload => { posts.push(payload); return response; },
    ...overrides,
  });
  return { app, posts, flow, draft: () => app.checkout().checkoutData };
}

test('payment eligibility combines both responses in either order and fails closed', async () => {
  const profile = (isBanned = false) => async () => ({
    success: true, data: { user: { _id: 'A', isBanned } },
  });
  const flags = (cod, kpay) => async () => ({
    status: 'success', data: [{ name: 'cod', value: cod }, { name: 'kpay', value: kpay }],
  });
  for (const [a, b, banned, expected] of [
    [true, true, false, [COD, KPAY]], [true, false, false, [COD]],
    [false, true, false, [KPAY]], [true, false, true, []],
    [true, true, true, [KPAY]], [false, false, false, []],
  ]) {
    const slow = fn => async () => { await Promise.resolve(); return fn(); };
    for (const delayProfile of [true, false]) {
      const user = profile(banned);
      const switches = flags(a, b);
      const result = await paymentOptions('A', delayProfile ? slow(user) : user, delayProfile ? switches : slow(switches));
      assert.deepEqual(result.methods, expected);
    }
  }
  await assert.rejects(paymentOptions('A', profile(), flags(true, undefined)));
  await assert.rejects(paymentOptions('A', async () => ({ success: false }), flags(true, true)));
});

test('ten simultaneous submissions issue one POST, save the reference and exclude redirect secrets', async () => {
  const { app, posts, flow, draft } = await setup(KPAY);
  const guard = flow();
  const replies = await Promise.all(Array.from({ length: 10 }, () => guard.submit(draft(), 'A')));
  assert.equal(replies.filter(r => r.kind === 'busy').length, 9);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].subTotal, 4500);
  assert.equal(posts[0].finalAmount, 6500);
  assert.deepEqual(posts[0].products, [{ stockId: '1', quantity: 5 }]);
  assert.equal(draft().orderResponse.totalAmount, 6500);
  assert.ok(!app.db.get('checkout-storage:A').includes('transient-only'));
  assert.equal((await flow().submit(draft(), 'A')).kind, 'pending');
  assert.equal(posts.length, 1);
  assert.equal(app.cart().getTotalItems(), 5);
});

test('edited cart, changed address, stale rate, disabled method or failed verification prevent POST', async () => {
  const { app, posts, flow, draft } = await setup();
  assert.equal((await flow({ options: async () => ({ addresses: [], methods: [COD] }) }).submit(draft(), 'A')).kind, 'review');
  assert.equal((await flow({ rates: async () => ({ ...delivery, deliveryFee: 999 }) }).submit(draft(), 'A')).kind, 'review');
  assert.equal((await flow({ options: async () => ({ addresses: [address], methods: [KPAY] }) }).submit(draft(), 'A')).kind, 'method');
  assert.equal((await flow({ options: async () => { throw Error('offline'); } }).submit(draft(), 'A')).kind, 'retry');
  const result = flow().submit(draft(), 'A');
  app.cart().addItem(light);
  assert.equal((await result).kind, 'review');
  assert.equal((await flow().submit(draft(), 'A')).kind, 'review');
  assert.equal(posts.length, 0);
});

test('write failure prevents POST while definitive rejection permits a fresh attempt', async () => {
  const { app, posts, flow, draft } = await setup();
  const write = app.disk.setItem;
  app.disk.setItem = async () => { throw Error('storage unavailable'); };
  assert.equal((await flow().submit(draft(), 'A')).kind, 'storage');
  assert.equal(posts.length, 0);
  assert.equal(draft().attempt, undefined);
  app.disk.setItem = write;
  const reject = async () => { throw Object.assign(Error('validation'), { response: { status: 422 } }); };
  assert.equal((await flow({ post: reject }).submit(draft(), 'A')).kind, 'rejected');
  assert.equal(draft().attempt, undefined);
  await flow().submit(draft(), 'A');
  assert.equal(posts.length, 1);
});

test('timeout without ID survives restart and logout, blocks repost and stays account-scoped', async () => {
  const { app, flow, draft } = await setup();
  const guard = flow({ post: async () => {
    assert.equal(JSON.parse(app.db.get('checkout-storage:A')).state.checkoutData.attempt.method, COD);
    throw Error('timeout');
  } });
  assert.equal((await guard.submit(draft(), 'A')).kind, 'unknown');
  await app.flushCart();
  const next = await fixture(app.db);
  assert.equal(next.cart().getTotalItems(), 5);
  assert.equal(next.hasPendingOrder(), true);
  await next.logout();
  await next.login('B');
  assert.equal(next.hasPendingOrder(), false);
  await next.logout();
  await next.login('A');
  assert.equal(next.hasPendingOrder(), true);
  const again = createSubmission({ cart: next.cart, checkout: next.checkout });
  assert.equal((await again.submit(next.checkout().checkoutData, 'A')).kind, 'pending');
  next.checkout().discardAttempt();
  assert.equal(next.hasPendingOrder(), false);
});

test('late POST response after logout never writes into a different account', async () => {
  const { app, flow, draft } = await setup(KPAY);
  const post = async () => {
    await app.logout();
    await app.login('B');
    return response;
  };
  assert.equal((await flow({ post }).submit(draft(), 'A')).kind, 'stale');
  assert.equal(app.hasPendingOrder(), false);
  assert.equal(app.cart().owner, 'B');
});

const reference = { owner: 'A', session: 1, method: KPAY, orderId: 'ord' };
const detail = extra => ({ success: true, data: {
  _id: 'ord', userId: { _id: 'A' }, paymentMethod: KPAY, status: 'confirmed', ...extra,
} });

test('payment verification requires the right account, order, method and KBZPay receipt', () => {
  const paid = { kbz_trade_status: 'PAY_SUCCESS' };
  for (const fields of [{ _id: 'other' }, { userId: 'B' }, { paymentMethod: COD }]) {
    assert.equal(paymentStatus(detail({ ...paid, ...fields }), reference), 'unknown');
  }
  assert.equal(paymentStatus(detail({}), reference), 'unknown');
  for (const status of ['pending', 'failed', 'cancelled']) {
    assert.equal(paymentStatus(detail({ status }), reference), status);
  }
  for (const status of ['confirmed', 'on-delivery', 'success']) {
    assert.equal(paymentStatus(detail({ ...paid, status }), reference), 'confirmed');
  }
  assert.equal(paymentStatus(detail({ paymentMethod: COD }), { ...reference, method: COD }), 'confirmed');
});

const tick = () => new Promise(resolve => setImmediate(resolve));
test('polling stops after 20 retries, never converts slow responses into failure', async () => {
  let calls = 0;
  const reports = [];
  const tasks = [];
  const stop = pollPayment({
    reference, current: () => true,
    fetch: async () => {
      if (++calls % 2 === 0) throw Error('offline');
      return detail({ status: 'pending' });
    },
    schedule: (task, ms) => { assert.equal(ms, 3000); tasks.push(task); },
    report: (...values) => reports.push(values),
  });
  await tick();
  for (let n = 0; n < 21 && tasks.length; n++) await tasks.shift()();
  stop();
  assert.equal(calls, 21);
  assert.equal(tasks.length, 0);
  assert.deepEqual(reports.at(-1), ['pending', false]);
  assert.ok(!reports.some(([status]) => status === 'failed'));
});

test('repeated callbacks share one status read and ignore an unmounted listener', async () => {
  let release, calls = 0;
  const results = [];
  const config = {
    reference, current: () => true,
    fetch: () => { calls++; return new Promise(resolve => { release = resolve; }); },
    report: value => results.push(value),
  };
  const stop = pollPayment(config);
  await tick();
  stop();
  const second = pollPayment(config);
  release(detail({ kbz_trade_status: 'PAY_SUCCESS' }));
  await tick();
  second();
  assert.equal(calls, 1);
  assert.deepEqual(results, ['confirmed']);
});

test('editing the cart during the durable write aborts submission before POST', async () => {
  const { app, flow, draft, posts } = await setup();
  const write = app.disk.setItem;
  app.disk.setItem = async (key, value) => {
    if (key === 'checkout-storage:A' && JSON.parse(value).state.checkoutData.attempt) {
      app.cart().adjustQuantity(light.id, 1);
    }
    return write(key, value);
  };
  assert.equal((await flow().submit(draft(), 'A')).kind, 'review');
  assert.equal(app.hasPendingOrder(), false);
  assert.equal(posts.length, 0);
});

test('a failed order ID write never causes a second POST or opens a signed redirect', async () => {
  const { app, flow, draft, posts } = await setup(KPAY);
  const write = app.disk.setItem;
  app.disk.setItem = async (key, value) => {
    if (key === 'checkout-storage:A' && JSON.parse(value).state.checkoutData.orderResponse) {
      throw Error('disk full');
    }
    return write(key, value);
  };
  const result = await flow().submit(draft(), 'A');
  assert.equal(result.kind, 'unknown');
  assert.equal(result.redirect, undefined);
  assert.equal(draft().orderResponse.orderId, 'ord');
  const next = await fixture(app.db);
  assert.equal(next.hasPendingOrder(), true);
  assert.equal(next.checkout().checkoutData.orderResponse, null);
  assert.equal(posts.length, 1);
});

test('a restored KBZPay reference survives a delay and leaves later cart edits untouched', async () => {
  const { app, flow, draft } = await setup(KPAY);
  await flow().submit(draft(), 'A');
  await app.flushCart();
  const next = await fixture(app.db);
  const { orderResponse, attempt } = next.checkout().checkoutData;
  assert.equal(orderResponse.orderId, 'ord');
  assert.equal(attempt.method, KPAY);
  next.cart().adjustQuantity(light.id, 1);
  const session = next.cart().session;
  let retry;
  const statuses = [];
  const stop = pollPayment({
    reference: { ...reference, session }, current: next.hasPendingOrder,
    fetch: async () => statuses.length ? detail({ kbz_trade_status: 'PAY_SUCCESS' }) : detail({ status: 'pending' }),
    schedule: task => { retry = task; },
    report: status => {
      statuses.push(status);
      if (status === 'confirmed') assert.ok(next.finishOrder('ord', session));
    },
  });
  await tick();
  assert.ok(next.hasPendingOrder());
  await retry();
  stop();
  assert.deepEqual(statuses, ['pending', 'confirmed']);
  assert.equal(next.cart().getTotalItems(), 6);
  assert.equal(next.hasPendingOrder(), false);
});

test('two foreground events in one turn still fetch the receipt once', async () => {
  const results = [];
  let calls = 0;
  const config = {
    reference, current: () => true,
    fetch: async () => { calls++; return detail({ kbz_trade_status: 'PAY_SUCCESS' }); },
    report: value => results.push(value),
  };
  pollPayment(config)();
  const stop = pollPayment(config);
  await tick();
  stop();
  assert.equal(calls, 1);
  assert.deepEqual(results, ['confirmed']);
});
