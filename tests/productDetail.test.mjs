import assert from 'node:assert/strict';
import test from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import { detailOptions, readStock } from '../utils/productDetail.mjs';

const live = code => ({ success: true, data: { data: { data: {
  _id: code, productCode: code, onSale: true, stockQuantity: 4, name: code, retailUnitPrice: 1000,
} } } });

test('five reads of one product share a request, expire at 60s and allow manual refresh', async () => {
  const client = new QueryClient();
  let calls = 0;
  const options = detailOptions('LED', async code => { calls++; return live(code); });
  assert.equal(options.gcTime, 600000);
  assert.equal(options.staleTime, 60000);
  await Promise.all([client.fetchQuery(options), client.fetchQuery(options)]);
  for (let i = 0; i < 3; i++) await client.fetchQuery(options);
  assert.equal(calls, 1);
  client.setQueryData(options.queryKey, old => old, { updatedAt: Date.now() - 61_000 });
  await client.fetchQuery(options);
  await client.fetchQuery({ ...options, staleTime: 0 });
  assert.equal(calls, 3);
  client.clear();
});

test('retry a network failure once, retain cached product on server errors and distinguish removal', async () => {
  const client = new QueryClient();
  let calls = 0;
  const options = detailOptions('LED', async code => ++calls === 1 ? { success: false } : live(code));
  await client.fetchQuery({ ...options, retryDelay: 1 });
  assert.equal(calls, 2);
  for (const [status, kind] of [[404, 'missing'], [500, 'server'], [undefined, 'network']]) {
    calls = 0;
    const read = detailOptions('LED', async () => { calls++; return { success: false, status }; });
    await assert.rejects(client.fetchQuery({ ...read, staleTime: 0, retryDelay: 1 }), { kind });
    assert.equal(calls, status ? 1 : 2);
    assert.equal(client.getQueryData(options.queryKey).name, 'LED');
  }
  assert.equal(detailOptions(' ').enabled, false);
  assert.throws(() => readStock(live('A'), 'B'), { kind: 'invalid' });
  client.clear();
});

test('rapid route changes keep product keys isolated and propagate cancellation', async () => {
  const client = new QueryClient();
  let finish, signal;
  const a = detailOptions('A', (code, options) => {
    signal = options.signal;
    return new Promise(resolve => { finish = resolve; });
  });
  const late = assert.rejects(client.fetchQuery(a));
  const b = detailOptions('B', live);
  await client.fetchQuery(b);
  await client.cancelQueries({ queryKey: a.queryKey });
  assert.equal(signal.aborted, true);
  finish(live('A'));
  await late;
  assert.equal(client.getQueryData(b.queryKey).name, 'B');
  assert.equal(client.getQueryData(a.queryKey), undefined);
  client.clear();
});
