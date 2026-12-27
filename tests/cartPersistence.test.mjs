import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, light } from './helpers/cartFixture.mjs';

test('guest survives restart and failed login, then transfers exactly once', async () => {
  const first = await fixture();
  first.cart().addItem({ ...light, token: 'not-cart-data', address: 'test' }, 2);
  await first.flushCart();
  assert.doesNotMatch(first.db.get('cart-storage'), /token|address/);
  const second = await fixture(first.db);
  await assert.rejects(second.login(''));
  assert.equal(second.cart().getTotalItems(), 2);
  await second.login('A');
  await second.login('A');
  const third = await fixture(first.db, 'network_error');
  assert.equal(third.cart().owner, 'A');
  assert.deepEqual(third.cart().items, [{ ...light, quantity: 2, price: 1000 }]);
});

test('signup without an ID claims guest items only after account validation', async () => {
  const app = await fixture(new Map(), { status: 'valid', data: { userId: 'verified' } });
  app.cart().addItem(light, 3);
  await app.login('');
  assert.equal(app.cart().owner, 'verified');
  assert.equal(app.cart().getTotalItems(), 3);
  const mismatch = await fixture(app.db, { status: 'valid', data: { userId: 'another' } });
  assert.equal(mismatch.cart().getTotalItems(), 0);
  assert.equal(mismatch.db.has('cart-storage'), false);
});

test('explicit logout, startup expiry and runtime 401 clear both memory and disk', async () => {
  for (const reason of ['logout', 'expired', '401']) {
    let app = await fixture();
    await app.login('A');
    app.cart().addItem(light);
    await app.flushCart();
    if (reason === 'expired') app = await fixture(app.db, 'invalid');
    else if (reason === '401') await app.unauthorized();
    else await app.logout();
    assert.equal(app.cart().items.length, 0);
    assert.equal(app.db.has('cart-storage'), false);
    const next = await fixture(app.db);
    await next.login('A');
    assert.equal(next.cart().items.length, 0);
  }
});

test('a guest 401 keeps guest items and account switches never transfer prior rows', async () => {
  const app = await fixture();
  app.cart().addItem(light, 2);
  await app.unauthorized();
  assert.equal(app.cart().getTotalItems(), 2);
  await app.login('A');
  app.checkout().setContactInfo({ name: 'fixture' });
  await app.login('B');
  assert.equal(app.cart().getTotalItems(), 0);
  assert.equal(app.checkout().checkoutData.contactInfo, null);
  await app.logout();
  app.cart().addItem(light, 1);
  await app.login('A');
  assert.equal(app.cart().getTotalItems(), 1);
  app.guest();
  assert.equal(app.cart().getTotalItems(), 0);
  await app.flushCart();
  assert.equal(app.db.has('cart-storage'), false);
});

test('logout wins races with an in-flight write and a delayed restore', async () => {
  const app = await fixture();
  await app.login('A');
  const write = app.disk.setItem;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  app.disk.setItem = async (key, value) => {
    if (key === 'cart-storage') await pending;
    await write(key, value);
  };
  app.cart().addItem(light);
  await Promise.resolve();
  const out = app.logout();
  release();
  await out;
  assert.equal(app.db.has('cart-storage'), false);

  app.cart().addItem(light);
  await app.flushCart();
  const old = app.db.get('cart-storage');
  let finish;
  app.disk.getItem = () => new Promise(resolve => { finish = resolve; });
  const restore = app.restoreCart(null);
  await Promise.resolve();
  await app.logout();
  finish(old);
  await restore;
  assert.equal(app.cart().items.length, 0);
});

test('reject corrupt, foreign and invalid carts, recalculate stored price and retry a write', async () => {
  const app = await fixture();
  const write = app.disk.setItem;
  let attempts = 0;
  app.disk.setItem = async (...args) => {
    if (++attempts === 1) throw new Error('transient');
    await write(...args);
  };
  app.cart().addItem(light, 5);
  await app.flushCart();
  assert.equal(attempts, 2);
  const saved = JSON.parse(app.db.get('cart-storage'));
  saved.items[0].price = 1;
  app.db.set('cart-storage', JSON.stringify(saved));
  await app.restoreCart(null);
  assert.equal(app.cart().getTotalPrice(), 4500);
  await app.restoreCart('B');
  assert.deepEqual(app.cart().items, []);
  saved.items[0].quantity = -1;
  for (const invalid of ['{', JSON.stringify(saved), '{"version":9}']) {
    app.db.set('cart-storage', invalid);
    await app.restoreCart(null);
    assert.deepEqual(app.cart().items, []);
  }
});

test('only the matching order clears its original unchanged cart, once', async () => {
  const app = await fixture();
  await app.login('A');
  app.cart().addItem(light);
  const { session, revision } = app.cart();
  app.checkout().setOrderItems([]);
  app.checkout().setOrderResponse({ orderId: 'first' }, revision);
  assert.equal(app.finishOrder('other', session), false);
  assert.equal(app.finishOrder('first', session + 1), false);
  app.cart().addItem(light);
  assert.equal(app.finishOrder('first', session), true);
  assert.equal(app.cart().getTotalItems(), 2);
  app.checkout().setOrderItems([]);
  app.checkout().setOrderResponse({ orderId: 'second' }, app.cart().revision);
  await app.flushCart();
  const restarted = await fixture(app.db);
  assert.equal(restarted.cart().getTotalItems(), 2);
  assert.equal(restarted.finishOrder('second', restarted.cart().session), true);
  await restarted.flushCart();
  assert.equal(restarted.db.has('cart-storage'), false);
  restarted.cart().addItem(light);
  assert.equal(restarted.finishOrder('second', restarted.cart().session), false);
  assert.equal(restarted.cart().getTotalItems(), 1);
});

test('pending payment stays with its account after logout and cannot clear a new guest transfer', async () => {
  const app = await fixture();
  await app.login('A');
  app.cart().addItem(light);
  app.checkout().setOrderResponse({ orderId: 'pending' }, app.cart().revision);
  await app.logout();
  await app.login('B');
  assert.equal(app.checkout().checkoutData.orderResponse, null);
  await app.logout();
  app.cart().addItem(light, 3);
  await app.login('A');
  assert.equal(app.finishOrder('pending', app.cart().session), true);
  assert.equal(app.cart().getTotalItems(), 3);
});
