import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture, light } from './helpers/cartFixture.mjs';

test('rapid taps use the current count, restore once and remove at zero', async () => {
  const app = await fixture();
  const { adjustQuantity } = app.cart();
  adjustQuantity(light.id, 1);
  assert.equal(app.cart().getTotalItems(), 0);
  app.cart().addItem(light);
  for (let i = 0; i < 10; i++) adjustQuantity(light.id, 1);
  assert.equal(app.cart().getTotalItems(), 11);
  assert.equal(app.cart().getTotalPrice(), 9900);
  await app.flushCart();

  const restored = await fixture(app.db);
  assert.equal(restored.cart().getTotalItems(), 11);
  for (let i = 0; i < 12; i++) restored.cart().adjustQuantity(light.id, -1);
  restored.cart().adjustQuantity(light.id, 1);
  assert.deepEqual(restored.cart().items, []);
  assert.equal(restored.cart().getTotalPrice(), 0);
  await restored.flushCart();
  assert.deepEqual((await fixture(app.db)).cart().items, []);
});

test('quantity changes apply unsorted wholesale tiers in both directions', async () => {
  const { cart } = await fixture();
  cart().addItem({
    ...light,
    wholeSale: [{ wholeSaleQuantity: 10, wholeSaleUnitPrice: 800 }, ...light.wholeSale],
  }, 4);
  assert.equal(cart().getTotalPrice(), 4000);
  for (const [delta, total] of [[1, 4500], [5, 8000], [-1, 8100], [-5, 4000], [-3, 1000]]) {
    cart().adjustQuantity(light.id, delta);
    assert.equal(cart().getTotalPrice(), total);
  }
});

test('changing one of 100 items preserves the remaining row references and order', async () => {
  const { cart, flushCart, db } = await fixture();
  for (let i = 0; i < 100; i++) cart().addItem({ ...light, id: String(i) });
  const before = cart().items;
  cart().adjustQuantity('51', 1);
  const after = cart().items;
  assert.equal(after.length, 100);
  for (const [index, row] of after.entries()) {
    assert.equal(row.id, String(index));
    assert.equal(row === before[index], index !== 51);
  }
  assert.equal(before[51].quantity, 1);
  assert.equal(after[51].quantity, 2);
  assert.equal(cart().getTotalItems(), 101);
  assert.equal(cart().getTotalPrice(), 101000);
  await flushCart();
  assert.deepEqual((await fixture(db)).cart().items, after);
});
