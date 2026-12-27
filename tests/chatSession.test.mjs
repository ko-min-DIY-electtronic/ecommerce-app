import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { startChat } from '../utils/chatSession.mjs';
import { createRecording } from '../utils/chatRecording.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));
const message = id => ({ _id: id, message: id, createdAt: '2026-01-0' + id });
const room = { _id: 'room', userId: 'A' };
const page = (...ids) => ({ success: true, data: { conversation: room, messages: ids.map(message) } });
function fixture(custom = {}) {
  const socket = new EventEmitter();
  let joins = 0, leaves = 0;
  socket.on('chat:join', () => joins++);
  socket.on('chat:leave', () => leaves++);
  const state = {};
  const chat = startChat({
    owner: 'A', active: () => true, socket,
    connect: async () => { socket.connected = true; socket.emit('connect'); },
    release: () => { socket.connected = false; },
    fetchPage: async () => page('2', '1'),
    post: async () => ({ success: true, data: { conversation: room, message: message('3') } }),
    update: patch => Object.assign(state, patch),
    ...custom,
  });
  return { chat, socket, state, counts: () => [joins, leaves] };
}

test('ten visits each have one room and one listener, cleanup is idempotent', async () => {
  for (let i = 0; i < 10; i++) {
    const { chat, socket, counts } = fixture();
    await tick();
    assert.equal(socket.listenerCount('chat:message'), 1);
    assert.deepEqual(counts(), [1, 0]);
    chat.close();
    chat.close();
    assert.deepEqual(counts(), [1, 1]);
    for (const event of ['connect', 'disconnect', 'connect_error', 'chat:message']) {
      assert.equal(socket.listenerCount(event), 0);
    }
    assert.equal(socket.connected, false);
  }
});

test('HTTP text and attachment echoes deduplicate, reconnect joins once and fetches latest', async () => {
  let reads = 0;
  const { chat, socket, state, counts } = fixture({ fetchPage: async () => ++reads > 1 ? page('4','3') : page('1') });
  await tick();
  socket.emit('chat:message', message('3'));
  await chat.send('test');
  await chat.send({ type: 'image' });
  await chat.send({ type: 'voice' });
  socket.emit('chat:message', { ...message('2'), conversationId: 'other' });
  socket.emit('chat:message', { _id: 'bad', message: {} });
  assert.deepEqual(state.messages.map(row => row._id), ['1', '3']);
  socket.connected = false;
  socket.emit('disconnect');
  socket.connected = true;
  socket.emit('connect');
  await tick();
  assert.deepEqual(counts(), [2, 0]);
  assert.equal(reads, 2);
  assert.deepEqual(state.messages.map(row => row._id), ['1', '3', '4']);
  chat.close();
});

test('offline, malformed, cross-account responses can retry, older pages are not fetched twice', async () => {
  let calls = 0;
  const { chat, state } = fixture({ fetchPage: async number => {
    if (++calls === 1) throw Error('timeout');
    if (calls === 2) return { success: true, data: { messages: null } };
    if (calls === 3) return { success: true, data: { ...page('2').data, conversation: { ...room, userId: 'B' } } };
    if (number === 1) return { success: true, data: { ...page('2').data, pagination: { hasMore: true } } };
    return page('2','1');
  } });
  await tick();
  assert.equal(state.failed, 1);
  assert.equal(state.loading, false);
  await chat.retry(); await chat.retry();
  assert.equal(state.messages, undefined);
  await chat.retry();
  await Promise.all([chat.more(), chat.more()]);
  assert.equal(calls, 5);
  assert.deepEqual(state.messages.map(row => row._id), ['1','2']);
  chat.close();
});

test('aborted history and late POST cannot reach another session, simultaneous sends have one writer', async () => {
  let finishRead, finishPost, signal, active = true;
  const { chat, state } = fixture({
    active: () => active,
    fetchPage: (_, __, options) => new Promise(resolve => { signal = options.signal; finishRead = resolve; }),
    post: () => new Promise(resolve => { finishPost = resolve; }),
  });
  const send = chat.send('text');
  assert.equal(await chat.send('text'), 'busy');
  active = false;
  chat.close();
  assert.ok(signal.aborted);
  finishRead(page('1'));
  finishPost({ success: true, data: { conversation: room, message: message('3') } });
  assert.equal(await send, 'stale');
  await tick();
  assert.equal(state.messages, undefined);
});

test('voice permission is lazy, denial, cancel, quick taps and blur never send', async () => {
  for (const action of ['deny','cancel','short','close','send','late']) {
    let requests = 0, time = 0, stops = 0, sends = 0, denied = 0;
    const capture = createRecording({
      recorder: { uri: 'local', prepareToRecordAsync: async () => {}, record() {}, stop: async () => { stops++; } },
      permission: async () => { requests++; return { granted: action !== 'deny' }; },
      onStart() {}, onStop() {}, mode: async () => {}, now: () => time,
      denied: () => denied++, send: () => sends++,
    });
    assert.equal(requests, 0);
    const pending = capture.start();
    if (action === 'late') capture.close();
    await pending;
    time = action === 'short' ? 150 : 700;
    if (action === 'close') await capture.close();
    else await capture.finish(action !== 'cancel');
    assert.equal(requests, 1);
    assert.equal(sends, action === 'send' ? 1 : 0);
    assert.equal(stops, ['deny','late'].includes(action) ? 0 : 1);
    assert.equal(denied, action === 'deny' ? 1 : 0);
  }
});
