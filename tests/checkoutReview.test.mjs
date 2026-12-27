import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, light } from './helpers/cartFixture.mjs';
import { reviewCart } from '../utils/checkoutReview.mjs';

const zone = { deliveryZone: 'A', deliveryFee: 2000, additionalWeightCharge: 500 };
const item = { ...light, quantity: 1, price: 10000 };

test('review uses full kg bands, even with fractional weights', () => {
  for (const [unitWeight, expected] of [[2, 12000], [2.01, 12500], [3, 12500], [3.01, 13000]]) {
    const review = reviewCart([{ ...item, unitWeight }], zone);
    assert.equal(review.orderSummary.grandTotal, expected);
    assert.equal(review.orderItems[0].weight, unitWeight);
  }
  const rows = Array.from({ length: 20 }, (_, id) => ({ ...item, id, unitWeight: 0.1 }));
  assert.equal(reviewCart(rows, zone).orderSummary.overweightCharge, 0);
});

test('invalid or unsupported delivery never becomes a free order', () => {
  assert.equal(reviewCart([], zone), null);
  assert.equal(reviewCart([item], null), null);
  assert.equal(reviewCart([{ ...item, unitWeight: 0 }], zone), null);
  assert.equal(reviewCart([item], { ...zone, deliveryFee: 0 }), null);
  assert.equal(reviewCart([item], { ...zone, deliveryFee: NaN }), null);
  assert.equal(reviewCart([item], { ...zone, additionalWeightCharge: 0 }).orderSummary.grandTotal, 12000);
});

test('review captures 100 ordered rows, wholesale totals and the original revision together', async () => {
  const app = await fixture();
  await app.login('alice');
  for (let id = 0; id < 100; id++) app.cart().addItem({ ...light, id }, 5);
  const { items, revision } = app.cart();
  const review = reviewCart(items, zone);
  app.checkout().setReview(review, revision);
  const { checkoutData } = app.checkout();
  assert.equal(checkoutData.cartRevision, revision);
  assert.deepEqual(checkoutData.orderItems.map(row => row.id), items.map(row => row.id));
  assert.deepEqual(checkoutData.orderSummary, {
    subtotal: 450000, totalWeight: 125, shippingFee: 2000, overweightCharge: 61500, grandTotal: 513500,
  });
  app.cart().adjustQuantity(99, -1);
  assert.equal(checkoutData.orderItems[99].quantity, 5);
  assert.notEqual(app.cart().revision, revision);
});
