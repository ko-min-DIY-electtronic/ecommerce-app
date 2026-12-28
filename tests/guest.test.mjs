import test from 'node:test';
import assert from 'node:assert/strict';
import { guestPhone, guestOutcome } from '../utils/guestCheckout.mjs';
import { validateCart } from '../utils/stockReview.mjs';

test('guest phone accepts Myanmar numerals and international mobile format', () => {
  assert.equal(guestPhone('၀၉ ၀၀၀ ၀၀၀ ၀၀၀'), '09000000000');
  assert.equal(guestPhone('+95 9 000 000 000'), '09000000000');
  assert.equal(guestPhone('123'), '');
});

test('guest COD accepts unpaid pending only for the matching receipt', () => {
  const attempt = { method: 'cash-on-delivery', expectedTotal: 45000, orderId: 'a' };
  const data = { orderId: 'a', status: 'pending', paidAmount: 0, finalAmount: 45000, paymentMethod: attempt.method };
  assert.equal(guestOutcome(data, attempt), 'accepted');
  assert.equal(guestOutcome({ ...data, orderId: 'b' }, attempt), 'unknown');
  assert.equal(guestOutcome({ ...data, finalAmount: 1 }, attempt), 'unknown');
});

test('guest still checks stock and blocks on network failure', async () => {
  const result = await validateCart({ ready: true, owner: null, items: [{ id: '1', quantity: 1 }] },
    async () => { throw Error('offline'); });
  assert.equal(result.kind, 'unverified');
});
