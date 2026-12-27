import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { addressQuery, matchesAddress, resolveDelivery } from '../utils/checkoutDelivery.mjs';
import { fixture } from './helpers/cartFixture.mjs';

const address = { _id: 'home', city: 'A', township: 'B', address: 'Street' };
const rates = { _id: 'zone', deliveryFee: 2000, additionalWeightCharge: 0 };
const matcher = row => async () => ({ success: true, data: { deliveryZone: 'zone', rates: row } });

test('addresses share active and fresh reads, then refresh on change or session switch', async () => {
  const client = new QueryClient();
  let calls = 0;
  const fetch = async () => {
    calls++;
    return { success: true, data: calls === 1 ? [address] : { userAddressInfo: [] } };
  };
  const query = addressQuery('alice', 1, fetch);
  assert.equal(query.staleTime, 60000);
  await Promise.all([client.fetchQuery(query), client.fetchQuery(query)]);
  assert.deepEqual(await client.fetchQuery(query), [address]);
  assert.equal(calls, 1);
  await client.resetQueries({ queryKey: query.queryKey });
  assert.deepEqual(await client.fetchQuery(query), []);
  assert.equal(calls, 2);
  await client.fetchQuery(addressQuery('bob', 2, fetch));
  await client.fetchQuery(addressQuery('alice', 3, fetch));
  assert.equal(calls, 4);
  client.clear();
});

test('discard late reads on logout, reject malformed addresses and allow retry', async () => {
  const client = new QueryClient();
  let release;
  const options = addressQuery('alice', 1, () => new Promise(resolve => { release = resolve; }));
  const pending = client.fetchQuery(options);
  client.removeQueries({ queryKey: options.queryKey });
  release({ success: true, data: [address] });
  await assert.rejects(pending);
  assert.equal(client.getQueryData(options.queryKey), undefined);
  await assert.rejects(addressQuery('bob', 2, async () => ({ success: true, data: [{}] })).queryFn());
  assert.deepEqual(await addressQuery('bob', 2, async () => ({ success: true, data: [] })).queryFn(), []);
});

test('full matcher skips list, legacy matcher selects one exact zone and retains zero surcharge', async () => {
  let calls = 0;
  const list = async () => {
    calls++;
    return { status: 'success', data: [{ ...rates, _id: 'other', deliveryFee: 999 }, rates] };
  };
  const direct = await resolveDelivery(address, matcher(rates), list);
  assert.equal(calls, 0);
  assert.equal(direct.deliveryFee, 2000);
  const fallback = await resolveDelivery(address, matcher(undefined), list);
  assert.equal(calls, 1);
  assert.equal(fallback.additionalWeightCharge, 0);
  assert.equal(fallback.deliveryFee, 2000);
  for (const invalid of [{ reachable: false }, { deletedAt: 'yesterday' }, { _id: 'other' }, { deliveryFee: -1 }]) {
    await assert.rejects(resolveDelivery(address, matcher({ ...rates, ...invalid }), list));
  }
  await assert.rejects(resolveDelivery(address, matcher(), async () => ({ status: 'success', data: [] })));
});

test('editing an address invalidates only the draft, preserving pending order ownership', async () => {
  const app = await fixture();
  await app.login('alice');
  const info = { addressId: 'home', city: 'A', township: 'B', fullAddress: 'Street' };
  assert.ok(matchesAddress(info, address));
  assert.ok(!matchesAddress(info, { ...address, township: 'C' }));
  app.checkout().setAddressInfo(info);
  app.checkout().setOrderSummary({ grandTotal: 3000 });
  app.checkout().setOrderResponse({ orderId: 'pending' }, 9);
  app.checkout().resetDelivery();
  const draft = app.checkout().checkoutData;
  assert.equal(draft.addressInfo, null);
  assert.equal(draft.orderSummary, null);
  assert.equal(draft.orderResponse.orderId, 'pending');
  assert.equal(draft.orderRevision, 9);
});
