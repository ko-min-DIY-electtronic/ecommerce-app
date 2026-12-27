import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compileFunction } from 'node:vm';
import ts from 'typescript';
import * as storage from '../../utils/cartStorage.mjs';

const require = createRequire(import.meta.url);

// Run the actual Zustand stores without loading React Native or a live API.
function compile(name) {
  const file = new URL(`../../store/${name}.ts`, import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const run = compileFunction(outputText, ['require', 'exports'], { filename: file.pathname });
  return deps => {
    const exports = {};
    run(id => {
      if (Object.hasOwn(deps, id)) return deps[id];
      if (id === 'zustand' || id === 'zustand/middleware') return require(id);
      throw new Error('Unexpected store dependency: ' + id);
    }, exports);
    return exports;
  };
}

const cart = compile('cartStore');
const checkout = compile('checkoutStore');
const auth = compile('authStore');

export const light = {
  id: '1', name: 'မီးလုံး', productCode: 'LED', image: 'test.jpg', retailUnitPrice: 1000,
  unitWeight: 0.25, wholeSale: [{ wholeSaleQuantity: 5, wholeSaleUnitPrice: 900 }],
};

export async function fixture(db = new Map(), validation = 'valid') {
  const disk = {
    getItem: async key => db.get(key) ?? null,
    setItem: async (key, value) => { db.set(key, value); },
    removeItem: async key => { db.delete(key); },
  };
  const deps = {
    '@react-native-async-storage/async-storage': disk,
    '../utils/cartStorage.mjs': storage,
    '../services/order/createOrder': {},
  };
  const first = cart(deps);
  const second = checkout({ ...deps, './cartStore': first });
  let unauthorized;
  const third = auth({
    ...deps, './cartStore': first, './checkoutStore': second,
    '../services/auth/authStorage': {
      getStoredAuthToken: () => disk.getItem('fixture-token'),
      setStoredAuthToken: value => disk.setItem('fixture-token', value),
      clearStoredAuthToken: () => disk.removeItem('fixture-token'),
      clearLegacyUserProfile: async () => {},
      readLegacyUserProfile: async () => null,
    },
    '../services/auth/validateToken': {
      validateToken: async () => typeof validation === 'string' ? { status: validation } : validation,
    },
    '../services/api': { registerUnauthorizedHandler: handler => { unauthorized = handler; } },
    '../services/chat/socket': { disconnectSocket() {} },
  });
  const user = third.useAuthStore.getState;
  if (!user().isHydrated) await new Promise(resolve => third.useAuthStore.persist.onFinishHydration(resolve));
  await third.initializeShopping();
  return {
    ...first, ...second, cart: first.useCartStore.getState, checkout: second.useCheckoutStore.getState,
    login: id => user().login({ _id: id }, 'fixture'), logout: () => user().logout(),
    guest: () => user().continueAsGuest(),
    db, disk, unauthorized,
  };
}
