import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, light } from './helpers/cartFixture.mjs';
import { validateCart, confirmReview } from '../utils/stockReview.mjs';
import { reviewCart } from '../utils/checkoutReview.mjs';
import { createSubmission, COD, KPAY } from '../utils/checkoutSubmission.mjs';

const item = code => ({ ...light, id: code, productCode: code, name: 'LED ' + code });
const live = (code, fields) => ({ success: true, data: { data: { data: {
  ...item(code), _id: code, onSale: true, stockQuantity: 20, ...fields,
} } } });
const delivery = {
  addressId: 'a', city: 'Y', township: 'T', fullAddress: 'Street', deliveryZone: 'zone',
  deliveryFee: 2000, additionalWeightCharge: 500, checkedAt: 1,
};
const address = { _id: 'a', city: 'Y', township: 'T', address: 'Street' };
const active = { current: () => true };

async function setup(n = 1, method = COD) {
  const app = await fixture();
  await app.login('A');
  for (let i = 0; i < n; i++) app.cart().addItem(item(String(i)), 5);
  const refresh = () => {
    app.checkout().setContactInfo({ name: 'Buyer' });
    app.checkout().setAddressInfo(delivery);
    app.checkout().setReview(reviewCart(app.cart().items, delivery), app.cart().revision);
    app.checkout().setPaymentMethod(method);
  };
  refresh();
  const env = { posts: [], calls: 0, lookup: code => live(code) };
  const lookup = (code, opts) => { env.calls++; return env.lookup(code, opts); };
  const stock = (cart, opts) => validateCart(cart, lookup, opts);
  const flow = createSubmission({
    cart: app.cart, checkout: app.checkout, stock,
    options: async () => ({ methods: [COD, KPAY], addresses: [address] }),
    rates: async () => delivery,
    post: async payload => {
      env.posts.push(payload);
      return { success: true, data: { orderId: 'test', kpay: { result: 'SUCCESS' } } };
    },
  });
  return { ...app, env, lookup, refresh, check: opts => stock(app.cart(), opts),
    submit: options => flow.submit(app.checkout().checkoutData, 'A', () => true, options) };
}

test('1/10/20/100 distinct codes read twice, progress is monotonic, max four workers, single mock POST', async () => {
  for (const count of [1, 10, 20, 100]) {
    const app = await setup(count);
    let busy = 0, peak = 0;
    const progress = [];
    app.env.lookup = async code => {
      peak = Math.max(peak, ++busy);
      await new Promise(resolve => setImmediate(resolve));
      busy--;
      return live(code);
    };
    assert.equal((await app.check({ progress: (done, total) => progress.push([done, total]) })).kind, 'unchanged');
    assert.deepEqual(progress, Array.from({ length: count }, (_, i) => [i + 1, count]));
    const results = await Promise.all([app.submit(), app.submit()]);
    assert.equal(results[0].kind, 'pending');
    assert.equal(results[1].kind, 'busy');
    assert.equal(app.env.posts.length, 1);
    assert.equal(peak, Math.min(count, 4));
    assert.equal(app.env.calls, count * 2);
    assert.equal((await app.submit()).kind, 'pending');
    assert.equal(app.env.calls, count * 2);
  }
});

test('deduplicated reads reject ID swaps, malformed responses and mixed network failures without partial edits', async () => {
  const app = await setup(3);
  const before = app.cart();
  const duplicate = { ...before, items: [before.items[0], { ...before.items[1], productCode: '0' }] };
  assert.equal((await validateCart(duplicate, app.lookup)).kind, 'unverified');
  assert.equal(app.env.calls, 1);
  for (const fail of [() => { throw Error('timeout'); }, () => ({ success: false, status: 500 }),
    () => live('1', { unitWeight: 0 }), () => live('1', { wholeSale: [{}] }), () => live('other')]) {
    app.env.lookup = code => code === '1' ? fail() : live(code, { stockQuantity: 0 });
    const preview = await app.check();
    assert.equal(preview.kind, 'unverified');
    assert.deepEqual(preview.failures, ['LED 1']);
    assert.equal((await app.submit()).kind, 'unverified');
    assert.equal(app.cart(), before);
    assert.equal(app.hasPendingOrder(), false);
    assert.equal(app.env.posts.length, 0);
  }
});

test('shortages, sale stops, 404 and wholesale or weight changes require fresh consent and one commit', async () => {
  const app = await setup(6);
  const before = app.cart();
  const fields = [{ stockQuantity: 4 }, { onSale: false }, {}, { stockQuantity: 0 },
    { wholeSale: [], isDiscounted: true, discountPercentage: 25, unitWeight: 1 }, {}];
  app.env.lookup = code => code === '2' ? { success: false, status: 404 } : live(code, fields[+code]);
  const first = await app.check();
  assert.equal(first.kind, 'changed');
  assert.equal(first.beforeTotal, 27000);
  assert.equal(first.afterTotal, 4000 + 3750 + 4500);
  assert.equal(first.changes.length, 5);
  assert.equal(app.cart(), before);
  fields[0].stockQuantity = 3;
  const updated = await confirmReview(first, app.cart, app.lookup, active);
  assert.equal(updated.kind, 'changed');
  assert.equal(app.cart(), before);
  let writes = 0;
  const stop = app.useCartStore.subscribe(() => writes++);
  const applied = await confirmReview(updated, app.cart, app.lookup, active);
  assert.deepEqual(applied, { kind: 'applied', empty: false });
  assert.equal(writes, 1);
  assert.equal(app.cart().items[2], before.items[5]);
  assert.equal(app.cart().getTotalPrice(), 11250);
  assert.equal((await confirmReview(updated, app.cart, app.lookup, active)).kind, 'stale');
  assert.equal((await app.submit()).kind, 'review');
  assert.equal(app.env.posts.length, 0);
  app.refresh();
  assert.equal(app.checkout().checkoutData.orderSummary.overweightCharge, 2500);
  stop();
});

test('empty cart only after confirmed removals, stale cart and account changes invalidate consent', async () => {
  for (const action of ['empty', 'edit', 'logout', 'retry']) {
    const app = await setup();
    app.env.lookup = code => live(code, { stockQuantity: 0 });
    const result = await app.check();
    assert.equal(result.items.length, 0);
    assert.equal(app.cart().items.length, 1);
    if (action === 'edit') app.cart().adjustQuantity('0', 1);
    if (action === 'logout') { await app.logout(); await app.login('B'); }
    if (action === 'retry') app.env.lookup = () => ({ success: false });
    const previous = app.cart();
    const accepted = await confirmReview(result, app.cart, app.lookup, active);
    if (action === 'empty') {
      assert.deepEqual(accepted, { kind: 'applied', empty: true });
      assert.equal(app.cart().items.length, 0);
    } else {
      assert.equal(accepted.kind, action === 'retry' ? 'unverified' : 'stale');
      assert.equal(app.cart(), previous);
    }
    assert.equal(app.env.posts.length, 0);
  }
});

test('cancelled validation stops queued reads before an attempt or POST', async () => {
  const app = await setup(20);
  const controller = new AbortController();
  const original = app.cart();
  const result = await app.submit({ signal: controller.signal, progress: () => controller.abort() });
  assert.equal(result.kind, 'stale');
  assert.equal(app.env.calls, 4);
  assert.equal(app.cart(), original);
  assert.equal(app.hasPendingOrder(), false);
  assert.equal(app.env.posts.length, 0);
});

test('COD and KBZPay recheck step 4 changes and never auto-submit after acceptance', async () => {
  for (const method of [COD, KPAY]) {
    const app = await setup(1, method);
    assert.equal((await app.check()).kind, 'unchanged');
    app.env.lookup = code => live(code, { wholeSale: [], retailUnitPrice: 1250 });
    const result = await app.submit();
    assert.equal(result.kind, 'changed');
    assert.equal(app.hasPendingOrder(), false);
    assert.equal((await confirmReview(result, app.cart, app.lookup, active)).kind, 'applied');
    assert.equal(app.env.posts.length, 0);
    app.refresh();
    const submitted = await app.submit();
    assert.equal(submitted.kind, 'pending');
    assert.equal(!!submitted.redirect, method === KPAY);
    assert.equal(app.env.posts.length, 1);
    assert.equal(app.env.posts[0].finalAmount, 8250);
  }
});

test('cancellation while the checkout guards are checking rates prevents a late POST', async () => {
  const app = await setup();
  const controller = new AbortController();
  const result = await app.submit({ signal: controller.signal, onValidated: () => controller.abort() });
  assert.equal(result.kind, 'stale');
  assert.equal(app.env.posts.length, 0);
  assert.equal(app.hasPendingOrder(), false);
});

test('weight alone triggers a review and changing tiers during consent requires another review', async () => {
  const app = await setup();
  app.env.lookup = code => live(code, { unitWeight: 0.75 });
  const first = await app.submit();
  assert.equal(first.kind, 'changed');
  assert.equal(first.beforeTotal, first.afterTotal);
  app.env.lookup = code => live(code, { unitWeight: 0.75, wholeSale: [
    { wholeSaleQuantity: 5, wholeSaleUnitPrice: 800 },
  ] });
  const next = await confirmReview(first, app.cart, app.lookup, active);
  assert.equal(next.kind, 'changed');
  assert.equal(next.afterTotal, 4000);
  assert.equal(app.cart().getTotalPrice(), 4500);
  assert.equal(app.env.posts.length, 0);
});
