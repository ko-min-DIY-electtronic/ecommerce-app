import assert from 'node:assert/strict';
import test from 'node:test';
import { collectProducts, PAGE_SIZE, readPage } from '../utils/catalogPages.mjs';

const products = Array.from({ length: 47 }, (_, index) => ({
  _id: String(index),
  productCode: 'DIY-' + index,
  name: 'Part ' + index,
}));

test('legacy responses stay searchable past the display window without fetching a duplicate page', () => {
  const page = readPage({ data: products }, 1);
  assert.equal(page.nextPage, undefined);
  assert.equal(page.items.length, 47);
  assert.equal(collectProducts([page]).slice(0, PAGE_SIZE).length, 20);
  assert.deepEqual(collectProducts([page], 'diy-46'), [products[46]]);
});

test('server pages preserve order, totals and unique IDs across overlapping responses', () => {
  const first = readPage({
    data: products.slice(0, 20),
    pagination: { page: 1, totalPages: 2, totalCount: 39, hasNextPage: true },
  }, 1);
  const last = readPage({
    data: products.slice(19, 39),
    pagination: { page: 2, totalPages: 2, hasNextPage: false },
  }, 2);
  assert.equal(first.nextPage, 2);
  assert.equal(first.total, 39);
  assert.equal(last.nextPage, undefined);
  assert.deepEqual(collectProducts([first, last]), products.slice(0, 39));
  assert.deepEqual(collectProducts([first, last], 'part 38'), [products[38]]);
});

test('stale, empty and malformed pages cannot trigger endless requests', () => {
  const pagination = { page: 1, totalPages: 4 };
  assert.equal(readPage({ data: products, pagination }, 1).nextPage, 2);
  assert.equal(readPage({ data: products, pagination }, 2).nextPage, undefined);
  assert.equal(readPage({ data: [], pagination }, 1).nextPage, undefined);
  assert.throws(() => readPage({ data: {} }, 1));
  assert.throws(() => readPage({ success: false, data: [] }, 1));
});
