import assert from 'node:assert/strict';
import test from 'node:test';
import { InfiniteQueryObserver, QueryClient } from '@tanstack/react-query';
import { readPage } from '../utils/catalogPages.mjs';
import { SEARCH_FRESH_MS, scheduleSearch, searchSource } from '../utils/searchTiming.mjs';

function fixture(t, respond) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  t.after(() => client.clear());
  const calls = [];
  function options(name, category) {
    return {
      queryKey: ['catalog', ...searchSource(name, category)],
      staleTime: SEARCH_FRESH_MS,
      initialPageParam: 1,
      getNextPageParam: page => page.nextPage,
      queryFn: async ({ queryKey, pageParam, signal }) => {
        const [, , term, group] = queryKey;
        const call = { term, group, signal };
        calls.push(call);
        return readPage({ data: await respond(call) }, pageParam);
      },
    };
  }
  return { client, calls, options };
}

test('identical searches share one request, but category and category-only searches are distinct', async t => {
  const { client, calls, options } = fixture(t, ({ term, group }) => [{ name: term, group }]);
  const search = (...args) => client.fetchInfiniteQuery(options(...args));
  await Promise.all([search(' Arduino '), search('Arduino', '')]);
  await search('Arduino');
  assert.equal(calls.length, 1);
  await search('Arduino', 'Board');
  await search('', 'Board');
  assert.deepEqual(calls.map(({ term, group }) => [term, group]),
    [['Arduino', ''], ['Arduino', 'Board'], ['', 'Board']]);
});

test('an abandoned request cannot overwrite a later search, even if transport resolves late', async t => {
  const pending = new Map();
  const { client, calls, options } = fixture(t, ({ term }) =>
    new Promise(resolve => pending.set(term, resolve)));
  const observer = new InfiniteQueryObserver(client, options('old'));
  const unsubscribe = observer.subscribe(() => {});
  t.after(unsubscribe);
  observer.setOptions(options('အသစ်'));
  assert.equal(calls[0].signal.aborted, true);
  const result = observer.refetch({ cancelRefetch: false });
  pending.get('အသစ်')([{ name: 'new' }]);
  await result;
  pending.get('old')([{ name: 'old' }]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(observer.getCurrentResult().data.pages[0].items[0].name, 'new');
  assert.equal(client.getQueryData(options('old').queryKey), undefined);
});

test('a failed search can be retried and a successful empty response is reusable', async t => {
  let offline = true;
  const { client, calls, options } = fixture(t, () => {
    if (offline) throw new Error('offline');
    return [];
  });
  await assert.rejects(client.fetchInfiniteQuery(options('test')), /offline/);
  offline = false;
  await client.fetchInfiniteQuery(options('test'));
  let active;
  scheduleSearch(client, 'test', value => { active = value; });
  assert.equal(active, 'test');
  const repeat = await client.fetchInfiniteQuery(options('test'));
  assert.deepEqual(repeat.pages[0].items, []);
  assert.equal(calls.length, 2);
});
