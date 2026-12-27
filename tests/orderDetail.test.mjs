import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { detailQuery, lineAmount, orderSummary, paymentInfo } from '../utils/orderDetail.mjs';
import { historyKey, orderStatuses, watchOrders } from '../utils/orderHistory.mjs';
import { fixture } from './helpers/cartFixture.mjs';

const order = { _id: 'one', userId: { _id: 'A' }, paymentMethod: 'k-pay', status: 'confirmed' };
const response = data => ({ success: true, data });

test('recorded wholesale totals take precedence over retail lines and current prices', () => {
  const products = [{ quantity: 5, unitPrice: 1000, retailUnitPrice: 2000 }];
  const bill = orderSummary({ products, subTotal: 4000, finalAmount: 5100, totalAmount: 9000,
    delivery: { baseDeliveryFee: 800, calculatedDeliveryFee: 1100, additionalWeightCharge: 300 } });
  assert.equal(bill.subtotal, 4000);
  assert.equal(bill.total, 5100);
  assert.equal(bill.showLineTotals, false);
  assert.equal(bill.shipping, 800);
  assert.equal(bill.extra, 300);
  assert.equal(orderSummary({ ...bill, finalAmount: 0 }).total, 0);
  assert.equal(orderSummary({ finalAmount: ' ', totalAmount: '1500' }).total, 1500);
});

test('historical discount, zero, missing lines and combined shipping do not invent charges', () => {
  const line = { quantity: '2', unitPrice: '1000', isDiscounted: true, discountPercentage: 20 };
  assert.equal(lineAmount(line), 1600);
  assert.equal(lineAmount({ ...line, unitPrice: null }), null);
  const bill = orderSummary({ products: [line], tax: 200, discount: 50,
    delivery: { calculatedDeliveryFee: 1200, baseDeliveryFee: 1000, additionalWeightCharge: 200 } });
  assert.equal(bill.total, 2950);
  assert.equal(bill.showLineTotals, true);
  assert.equal(orderSummary({ delivery: { calculatedDeliveryFee: 1500 } }).shipping, 1500);
  assert.equal(orderSummary({ products: [null] }).total, null);
  assert.equal(orderSummary({ products: [] }).subtotal, null);
  assert.equal(orderSummary({ subtotal: 0, delivery: { baseDeliveryFee: 0 } }).total, 0);
});

test('only matching Phase 6 references open payment checks and order status alone is not payment', () => {
  const draft = { orderResponse: { orderId: 'one' }, attempt: { method: 'k-pay' } };
  for (const [status] of orderStatuses) {
    const data = { ...order, status };
    assert.equal(paymentInfo(data, 'A', draft).verified, false);
    assert.equal(paymentInfo({ ...data, kbz_trade_status: 'PAY_SUCCESS' }, 'A', draft).verified,
      ['confirmed', 'on-delivery', 'success'].includes(status));
  }
  assert.equal(paymentInfo(order, 'A', draft).canCheck, true);
  assert.equal(paymentInfo(order, 'B', draft).canCheck, false);
  assert.equal(paymentInfo({ ...order, _id: 'two' }, 'A', draft).canCheck, false);
  assert.equal(paymentInfo({ ...order, paymentMethod: 'cash-on-delivery' }, 'A', draft).canCheck, false);
  assert.equal(paymentInfo({ ...order, paymentMethod: 'cash-down' }, 'A').verified, false);
});

test('fresh detail updates the correct list status, rejects mismatches and isolates rapid switches', async () => {
  const client = new QueryClient();
  const key = historyKey('A', 1);
  client.setQueryData(key, [{ _id: 'one', status: 'pending' }], { updatedAt: 123 });
  const read = (id, fetch) => client.fetchQuery(detailQuery(client, 'A', 1, id, fetch));
  await assert.rejects(read('one', () => response({ ...order, userId: 'B' })));
  await assert.rejects(read('one', () => response({ ...order, _id: 'two' })));
  let finish;
  const first = read('one', () => new Promise(resolve => { finish = resolve; }));
  const second = await read('two', () => response({ ...order, _id: 'two' }));
  finish(response(order));
  await first;
  assert.equal(second._id, 'two');
  assert.equal(client.getQueryData(key)[0].status, 'confirmed');
  assert.equal(client.getQueryState(key).dataUpdatedAt, 123);
  assert.deepEqual(await read('one', () => assert.fail('expected cache')), order);
  client.setQueryData(key, [{ _id: 'one', status: 'success' }]);
  assert.equal((await read('one', () => response({ ...order, status: 'success' }))).status, 'success');
  client.clear();
});

test('a delayed detail cannot restore a signed-out account or touch the cart', async () => {
  const app = await fixture();
  await app.login('A');
  const client = new QueryClient();
  const stop = watchOrders(client, app.useCartStore, app.useCheckoutStore);
  let finish;
  const query = detailQuery(client, 'A', app.cart().session, 'one',
    () => new Promise(resolve => { finish = resolve; }));
  const cancelled = assert.rejects(client.fetchQuery(query));
  await app.logout();
  await app.login('B');
  const revision = app.cart().revision;
  finish(response(order));
  await cancelled;
  assert.equal(client.getQueryData(query.queryKey), undefined);
  assert.equal(app.cart().revision, revision);
  stop();
  client.clear();
});
