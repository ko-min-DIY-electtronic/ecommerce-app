import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, light } from './helpers/cartFixture.mjs';
import { createReorder, reviewProducts } from '../utils/reorder.mjs';

const line = (id, quantity = 1) => ({ stockId: id, productCode: id, quantity, name: id });
const live = (id, overrides) => ({ success: true, data: { data: { data: {
  ...light, _id: id, productCode: id, stockQuantity: 6, onSale: true, ...overrides,
} } } });

async function setup(products = [line('1', 10)]) {
  const app = await fixture();
  await app.login('A');
  const env = {
    order: { _id: 'order', userId: 'A', status: 'success', products },
    product: {}, added: 0, reads: 0, active: true,
  };
  const actions = createReorder({
    owner: 'A', session: app.cart().session, getCart: app.cart,
    active: () => env.active, pending: app.hasPendingOrder,
    fetchOrder: async () => { env.reads++; return { success: true, data: env.order }; },
    lookup: code => env.lookup ? env.lookup(code) : live(code, env.product),
    onChange: value => { env.state = value; }, onOrder: value => { env.status = value.status; },
    onAdded: n => { env.added += n; },
  });
  return { ...app, env, ...actions };
}

test('10, 20 and 100 codes are checked once per review, bounded at four, in original order', async () => {
  const { cart } = await setup();
  for (const n of [10, 20, 100]) {
    const products = Array.from({ length: n }, (_, i) => line(String(i)));
    let calls = 0, peak = 0, busy = 0;
    const review = await reviewProducts([...products, products[0]], async id => {
      calls++;
      peak = Math.max(peak, ++busy);
      await new Promise(resolve => setImmediate(resolve));
      busy--;
      return live(id);
    }, cart, () => true);
    assert.equal(calls, n);
    assert.equal(peak, 4);
    assert.deepEqual(review.additions.map(item => item.id), products.map(item => item.stockId));
    assert.equal(review.additions[0].quantity, 2);
    assert.equal(cart().items.length, 0);
  }
});

test('only successful matching orders reach product lookup, and a status change stops confirmation', async () => {
  const app = await setup();
  const { env, start, cancel, confirm, cart } = app;
  let calls = 0;
  env.lookup = id => { calls++; return live(id); };
  for (const status of ['pending', 'cancelled', 'on-delivery', 'confirmed', 'other']) {
    env.order.status = status;
    await start('order');
    assert.equal(env.state.error, 'status');
    assert.equal(env.status, status);
    cancel();
  }
  env.order.status = 'success';
  await start('other');
  assert.equal(env.state.error, 'read');
  cancel();
  env.order.userId = 'B';
  await start('order');
  assert.equal(env.state.error, 'read');
  assert.equal(calls, 0);
  cancel();
  env.order.userId = { _id: 'A' };
  await start('order');
  env.order.status = 'cancelled';
  await confirm(env.state.review);
  assert.equal(env.state.error, 'status');
  assert.equal(cart().items.length, 0);
});

test('partial additions require confirmation and combine current wholesale prices in one cart update', async () => {
  const app = await setup([line('1', 10), line('2', 2), line('3'), line('4')]);
  const { env, cart, start, confirm, cancel } = app;
  cart().addItem({ ...light, retailUnitPrice: 1800 }, 2);
  cart().addItem({ ...light, id: 'other' }, 2);
  const original = cart().items;
  env.lookup = id => {
    if (id === '3') return { success: false, status: 404 };
    if (id === '4') throw Error('offline');
    return live(id, { isDiscounted: true, discountPercentage: 15 });
  };
  await start('order');
  const preview = env.state.review;
  assert.deepEqual(preview.lines.map(row => row.add), [4, 2, 0, 0]);
  assert.deepEqual(preview.lines.map(row => row.reason), [undefined, undefined, 'unavailable', 'unknown']);
  assert.equal(preview.lines[0].total, 6);
  assert.equal(preview.lines[0].price, 900);
  assert.equal(preview.lines[1].price, 850);
  cancel();
  await confirm(preview);
  assert.equal(cart().items, original);
  let writes = 0;
  const stop = app.useCartStore.subscribe(() => writes++);
  await Promise.all([start('order'), start('order')]);
  const next = env.state.review;
  await Promise.all([confirm(next), confirm(next)]);
  assert.equal(env.reads, 3);
  assert.equal(env.added, 2);
  assert.equal(writes, 1);
  assert.equal(cart().items[1], original[1]);
  assert.deepEqual(cart().items.map(item => [item.quantity, item.price]), [[6, 900], [2, 1000], [2, 850]]);
  await app.flushCart();
  assert.deepEqual(JSON.parse(app.db.get('cart-storage')).items, cart().items);
  assert.equal(app.checkout().checkoutData.orderResponse, null);
  stop();
});

test('missing, invalid, substituted, disabled and fully reserved stock never enter the cart', async () => {
  const invalid = [{ stockQuantity: 0 }, { onSale: false }, { _id: 'alias' }, { productCode: 'other' },
    { unitWeight: 0 }, { stockQuantity: 2.5 }, { retailUnitPrice: -2 }, { wholeSale: [{}] },
    { isDiscounted: true, discountPercentage: 155 }, { stockQuantity: 1 }];
  const rows = invalid.map((_, i) => line(String(i)));
  const app = await setup([...rows, line('missing', null), line('zero', 0), line('fraction', 2.5), null]);
  app.cart().addItem({ ...light, id: '9' });
  const before = app.cart().items;
  app.env.lookup = id => live(id, invalid[Number(id)]);
  await app.start('order');
  const review = app.env.state.review;
  assert.equal(review.additions.length, 0);
  assert.equal(review.lines[9].reason, 'limit');
  await app.confirm(review);
  assert.equal(app.cart().items, before);
});

test('cart edits, new prices, stock and recovered connections require a new confirmation', async () => {
  const { env, cart, start, confirm, retry } = await setup([line('1', 3)]);
  env.lookup = () => ({ success: false });
  await start('order');
  assert.equal(env.state.review.lines[0].reason, 'unknown');
  env.lookup = null;
  await retry();
  for (const change of [
    () => cart().addItem({ ...light, id: 'other' }),
    () => { env.product.retailUnitPrice = 1500; },
    () => { env.product.stockQuantity = 2; },
  ]) {
    const old = env.state.review;
    change();
    await confirm(old);
    assert.ok(env.state.changed);
    await confirm(old);
    assert.equal(env.added, 0);
  }
  await confirm(env.state.review);
  assert.equal(env.added, 1);
  assert.equal(cart().items[1].quantity, 2);
  assert.equal(cart().items[1].price, 1500);
});

test('cancel, blur, logout or a pending payment during confirmation cannot change the cart', async () => {
  for (const mode of ['cancel', 'blur', 'logout', 'pending']) {
    const app = await setup();
    await app.start('order');
    let finish;
    const waiting = new Promise(resolve => { finish = resolve; });
    app.env.lookup = () => waiting;
    const confirming = app.confirm(app.env.state.review);
    await new Promise(resolve => setImmediate(resolve));
    if (mode === 'cancel') app.cancel();
    if (mode === 'blur') app.env.active = false;
    if (mode === 'logout') { await app.logout(); await app.login('B'); }
    if (mode === 'pending') await app.checkout().setOrderResponse({ orderId: 'previous' });
    finish(live('1'));
    await confirming;
    assert.equal(app.env.added, 0);
    assert.equal(app.cart().items.length, 0);
    if (mode === 'pending') assert.equal(app.env.state.error, 'pending');
  }
});

test('batch rejects wrong owner/session, stale revision, duplicate IDs and bad lines atomically', async () => {
  const { cart, start, env } = await setup();
  await start('order');
  const review = env.state.review;
  const [item] = review.additions;
  for (const change of [{ owner: 'B' }, { session: -1 }, { revision: -1 },
    { additions: [item, item] }, { additions: [item, { ...item, id: '2', quantity: 0 }] }]) {
    assert.equal(cart().applyReorder({ ...review, ...change }), false);
    assert.equal(cart().items.length, 0);
  }
});
