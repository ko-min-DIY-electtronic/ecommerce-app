import assert from 'node:assert/strict';
import test from 'node:test';
import { getAvailabilityNotice } from '../utils/productAvailability.mjs';

test('zero stock takes priority even when sales are paused or unknown', () => {
  for (const onSale of [true, false, null, undefined, 'false']) {
    assert.deepEqual(getAvailabilityNotice(0, onSale), {
      label: 'ပစ္စည်းပြတ်နေပါသည်',
      text: 'ပစ္စည်းပြတ်\nနေပါသည်',
    });
  }
});

test('positive stock only shows a pause notice for an explicit false', () => {
  for (const quantity of [1, 5]) {
    assert.deepEqual(getAvailabilityNotice(quantity, false), {
      label: 'လက်ရှိ ဝယ်ယူမရပါ',
      text: 'လက်ရှိ\nဝယ်ယူမရပါ',
    });
    for (const flag of [true, undefined, null, 0, '', 'false']) {
      assert.equal(getAvailabilityNotice(quantity, flag), null);
    }
  }
});

test('missing or invalid stock cannot produce either notice', () => {
  for (const quantity of [undefined, null, '0', '5', false, -1, 0.5, NaN, Infinity, 2 ** 53]) {
    for (const flag of [true, false]) {
      assert.equal(getAvailabilityNotice(quantity, flag), null);
    }
  }
});
