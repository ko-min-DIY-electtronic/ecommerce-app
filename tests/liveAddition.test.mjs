import test from 'node:test';
import assert from 'node:assert/strict';
import { createAddition } from '../utils/liveAddition.mjs';
import { fixture, light } from './helpers/cartFixture.mjs';

const product = { ...light, _id: light.id, onSale: true, stockQuantity: 20 };
const live = changes => ({ success: true, data: { data: { data: { ...product, ...changes } } } });

async function setup(count = 2) {
  const app = await fixture();
  if (count) app.cart().addItem(light, count);
  const env = { calls: 0, confirmations: [] };
  const action = createAddition({
    getCart: app.cart,
    lookup: (code, options) => {
      assert.equal(code, light.productCode);
      env.calls++;
      return env.lookup ? env.lookup(options) : live();
    },
    confirm: request => {
      env.confirmations.push(request);
      return env.consent?.(request) ?? true;
    },
  });
  return { ...app, ...action, env };
}

test('detail adds to the guest cart, uses combined wholesale tiers and survives login and restart', async () => {
  const app = await setup();
  assert.equal(await app.add(product, 5), 'added');
  assert.equal(app.cart().items[0].quantity, 7);
  assert.equal(app.cart().getTotalPrice(), 6300);
  assert.equal(app.env.calls, 1);
  assert.equal(app.env.confirmations.length, 0);
  await app.flushCart();
  const guest = await fixture(app.db);
  assert.equal(guest.cart().getTotalItems(), 7);
  await guest.login('A');
  await guest.flushCart();
  const again = await fixture(app.db);
  assert.equal(again.cart().getTotalPrice(), 6300);
});

test('a shortage requires consent, another GET and reconfirmation if price changes again', async () => {
  const app = await setup();
  const { env } = app;
  env.lookup = () => live({ stockQuantity: 6, wholeSale: [], retailUnitPrice: env.calls === 1 ? 1100 : 1200 });
  assert.equal(await app.add(product, 5), 'added');
  assert.equal(env.calls, 3);
  assert.equal(env.confirmations.length, 2);
  assert.equal(env.confirmations[0].next.quantity, 6);
  assert.equal(env.confirmations[0].existing, 2);
  assert.equal(app.cart().getTotalPrice(), 7200);
  assert.equal(await app.add(app.cart().items[0], 1), 'limit');
  assert.equal(env.calls, 4);
});

test('cart increments always read stock and local decrements restore discounted retail pricing', async () => {
  const app = await setup(3);
  app.env.lookup = () => live({ isDiscounted: true, discountPercentage: 5 });
  assert.equal(await app.add(app.cart().items[0], 1), 'added');
  assert.equal(app.env.confirmations.length, 1);
  assert.equal(app.cart().getTotalPrice(), 3800);
  assert.equal(await app.add(app.cart().items[0], 1), 'added');
  assert.equal(app.cart().getTotalPrice(), 4500);
  app.cart().adjustQuantity(light.id, -1);
  assert.equal(app.cart().getTotalPrice(), 3800);
  assert.equal(app.env.calls, 3);
});

test('price refusal, missing or invalid products, offline and no stock preserve the original cart', async () => {
  const app = await setup();
  app.env.consent = () => false;
  const before = app.cart();
  for (const [response, result] of [
    [live({ retailUnitPrice: 800 }), 'cancelled'], [live({ onSale: false }), 'limit'],
    [live({ stockQuantity: 0 }), 'limit'], [live({ _id: 'another' }), 'invalid'],
    [live({ unitWeight: 0 }), 'invalid'], [{ success: false, status: 404 }, 'missing'],
    [{ success: false }, 'retry'],
  ]) {
    app.env.lookup = () => response;
    assert.equal(await app.add(product, 1), result);
    assert.equal(app.cart(), before);
  }
});

test('double tap, cancellation, stale cart and logout cannot commit a delayed addition twice', async () => {
  for (const mode of ['double', 'cancel', 'edit', 'logout']) {
    const app = await setup();
    await app.login('A');
    let finish;
    app.env.lookup = () => new Promise(resolve => { finish = resolve; });
    const pending = app.add(product, 1);
    assert.equal(await app.add(product, 1), 'busy');
    if (mode === 'cancel') app.cancel();
    if (mode === 'edit') app.cart().adjustQuantity(light.id, -1);
    if (mode === 'logout') await app.logout();
    const before = app.cart();
    finish(live());
    assert.equal(await pending, mode === 'double' ? 'added' : 'stale');
    assert.equal(app.env.calls, 1);
    if (mode === 'double') assert.equal(app.cart().getTotalItems(), 3);
    else assert.equal(app.cart(), before);
  }
});
