import assert from 'node:assert/strict';
import test from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import { scheduleSearch, searchSource } from '../utils/searchTiming.mjs';

function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 100_000 });
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const events = [];
  let cancel;
  const type = value => {
    cancel?.();
    cancel = scheduleSearch(client, value, term => events.push(term));
  };
  return { client, events, type, unmount: () => cancel?.(), clock: t.mock.timers };
}

test('only the last term activates after a full 300 ms pause', t => {
  const { type, events, clock } = setup(t);
  for (const term of ['A', 'Ar', 'Ard']) {
    type(term);
    clock.tick(100);
  }
  type(' Arduino  ');
  clock.tick(299);
  assert.deepEqual(events.filter(Boolean), []);
  clock.tick(1);
  assert.deepEqual(events.filter(Boolean), ['Arduino']);
});

test('pauses longer than 300 ms activate each intermediate term once', t => {
  const { type, events, clock } = setup(t);
  const terms = ['မ', 'မီး', 'မီးလုံး'];
  for (const term of terms) {
    type(term);
    clock.tick(400);
  }
  assert.deepEqual(events.filter(Boolean), terms);
});

test('returning to an unfinished term restarts its delay, clear and unmount cancel', t => {
  const { type, events, clock, unmount } = setup(t);
  type('A');
  clock.tick(300);
  type('B');
  clock.tick(150);
  type('A');
  assert.equal(events.at(-1), '');
  clock.tick(299);
  assert.equal(events.at(-1), '');
  clock.tick(1);
  type('old');
  type('   ');
  clock.tick(500);
  type('new');
  unmount();
  clock.tick(500);
  assert.deepEqual(events.filter(Boolean), ['A', 'A']);
});

test('a fresh empty result bypasses the delay up to the one-minute boundary', t => {
  const { type, events, clock, client } = setup(t);
  client.setQueryData(['catalog', 'search', 'မီး', ''], { pages: [{ items: [] }], pageParams: [1] });
  clock.tick(59_999);
  type(' မီး ');
  assert.deepEqual(events, ['မီး']);
  type('');
  clock.tick(1);
  type('မီး');
  assert.equal(events.at(-1), '');
  clock.tick(300);
  assert.equal(events.at(-1), 'မီး');
});

test('category-specific or invalidated results cannot bypass the delay', t => {
  const { type, events, clock, client } = setup(t);
  const data = { pages: [{ items: [{ _id: '1' }] }], pageParams: [1] };
  client.setQueryData(['catalog', ...searchSource('A', 'tools')], data);
  type('A');
  assert.equal(events.at(-1), '');
  const key = ['catalog', ...searchSource('B')];
  client.setQueryData(key, data);
  type('B');
  assert.equal(events.at(-1), 'B');
  clock.tick(300);
  assert.deepEqual(events.filter(Boolean), ['B']);
  client.invalidateQueries({ queryKey: key });
  type('B');
  assert.equal(events.at(-1), '');
});
