import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import ts from 'typescript';

function moduleWithMocks(file, deps) {
  const { outputText } = ts.transpileModule(readFileSync(new URL('../services/' + file, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const exports = {};
  compileFunction(outputText, ['require', 'exports'])(id => {
    if (!(id in deps)) throw Error('Unexpected dependency ' + id);
    return deps[id];
  }, exports);
  return exports;
}

test('parallel 401s expire the current login once, skipping guest, exempt and late account responses', async () => {
  let expire = 0, request, fail;
  const interceptors = {
    request: { use: next => { request = next; } },
    response: { use: (_, error) => { fail = error; } },
  };
  let token = 'A';
  const api = moduleWithMocks('api.ts', {
    axios: { create: () => ({ interceptors }) },
    './auth/authStorage': { getStoredAuthToken: async () => token },
  });
  api.registerUnauthorizedHandler(async () => { expire++; token = null; });
  const config = await request({ headers: {}, url: '/api/v1/messages' });
  const reject = (config, status = 401) => assert.rejects(fail({ config, response: { status } }));
  await reject({ ...config, url: '/api/v1/login' });
  await reject(config, 500);
  token = 'B';
  await reject(config);
  assert.equal(expire, 0);
  const current = await request({ headers: {}, url: config.url });
  await Promise.all(Array.from({ length: 10 }, () => reject(current)));
  await reject({ headers: {}, url: config.url });
  assert.equal(expire, 1);
});

test('logout disconnects a reconnecting socket and prevents late token reads from connecting it', async () => {
  let connections = 0, closes = 0;
  const service = moduleWithMocks('chat/socket.js', {
    'socket.io-client': { io: () => ({ connect: () => connections++, disconnect: () => closes++ }) },
    '../auth/authStorage': { getStoredAuthToken: async () => 'fixture' },
  });
  assert.equal(connections, 0);
  const socket = service.getSocket();
  assert.equal(service.getSocket(), socket);
  const pending = service.connectSocket(socket, () => true);
  service.disconnectSocket();
  await pending;
  assert.equal(connections, 0);
  assert.equal(closes, 1);
  const next = service.getSocket();
  assert.notEqual(next, socket);
  await service.connectSocket(next, () => true);
  assert.equal(connections, 1);
  service.disconnectSocket(socket);
  assert.equal(closes, 1);
  service.disconnectSocket();
  assert.equal(closes, 2);
  assert.deepEqual(next.auth, {});
});
