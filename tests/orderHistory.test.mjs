import assert from 'node:assert/strict';
import test from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import { fixture } from './helpers/cartFixture.mjs';
import {
  canReorder, filterOrders, historyQuery, orderStatuses, statusLabel, watchOrders,
} from '../utils/orderHistory.mjs';

const rows = Array.from({ length: 100 }, (_, index) => ({
  _id: String(index), status: orderStatuses[index % 5][0], userId: { _id: 'A' },
  createdAt: new Date(1700000000000 + index * 1000).toISOString(), products: [{}],
}));
const response = orders => ({ success: true, data: { orders } });

test('all six filters use one request and only delivered orders can reorder', async () => {
  let calls = 0;
  const client = new QueryClient();
  const query = historyQuery('A', 1, async () => { calls++; return response(rows); });
  assert.equal(query.staleTime, 60000);
  const [all] = await Promise.all([client.fetchQuery(query), client.fetchQuery(query)]);
  assert.equal(all[0]._id, '99');
  assert.equal(all[0].products, undefined);
  assert.equal(filterOrders(all, 'all').length, 100);
  for (const [status, label] of orderStatuses) {
    const filtered = filterOrders(await client.fetchQuery(query), status);
    assert.equal(statusLabel(status), label);
    assert.equal(filtered.length, 20);
    assert.ok(filtered.every(row => row.status === status && canReorder(row) === (status === 'success')));
  }
  assert.equal(calls, 1);
  assert.equal(filterOrders([{ status: 'other' }], 'all').length, 1);
  assert.equal(canReorder({ status: 'other' }), false);
  client.clear();
});

test('empty list, no matches, malformed response, offline retry and wrong owner are distinct', async () => {
  const read = data => historyQuery('A', 1, async () => data).queryFn();
  assert.deepEqual(await read(response([])), []);
  const single = await read(response([rows[0]]));
  assert.equal(single.length, 1);
  assert.deepEqual(filterOrders(single, 'success'), []);
  await assert.rejects(read(response(null)));
  await assert.rejects(read(response([{ ...rows[0], userId: 'B' }])));
  const client = new QueryClient();
  const options = historyQuery('A', 1, async () => response(rows));
  await client.fetchQuery(options);
  await client.invalidateQueries({ queryKey: options.queryKey });
  await assert.rejects(client.fetchQuery({ ...options, queryFn: async () => { throw Error('offline'); } }));
  assert.equal(client.getQueryData(options.queryKey).length, 100);
  assert.equal((await client.fetchQuery(options)).length, 100);
  client.clear();
});

test('receipt changes invalidate history and a late refresh cannot cross sessions', async () => {
  const app = await fixture();
  await app.login('A');
  const client = new QueryClient();
  const stop = watchOrders(client, app.useCartStore, app.useCheckoutStore);
  const query = historyQuery('A', app.cart().session, async () => response([rows[0]]));
  await client.fetchQuery(query);
  await app.checkout().setOrderResponse({ orderId: 'ord' }, app.cart().revision);
  assert.ok(client.getQueryState(query.queryKey).isInvalidated);
  await client.fetchQuery(query);
  app.checkout().discardAttempt();
  assert.ok(client.getQueryState(query.queryKey).isInvalidated);
  let resolve;
  const waiting = client.fetchQuery({ ...query, queryFn: () => new Promise(done => { resolve = done; }) });
  const cancelled = assert.rejects(waiting);
  await app.logout();
  await app.login('B');
  resolve(rows);
  await cancelled;
  assert.equal(client.getQueryData(query.queryKey), undefined);
  stop();
  client.clear();
});
