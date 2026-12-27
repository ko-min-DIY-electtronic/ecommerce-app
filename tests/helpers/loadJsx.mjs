import { readFileSync } from 'node:fs';
import { compileFunction } from 'node:vm';
import * as jsx from 'react/jsx-runtime';
import ts from 'typescript';

// Shallow-render the real JSX with native views replaced by element names.
export function loadJsx(path, deps) {
  const file = new URL('../../' + path, import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: path,
    compilerOptions: {
      allowJs: true, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  const run = compileFunction(outputText, ['require', 'exports'], { filename: file.pathname });
  run(id => {
    if (id === 'react/jsx-runtime') return jsx;
    if (Object.hasOwn(deps, id)) return deps[id];
    if (id === 'react-native') return {
      View: 'View', Text: 'Text', TouchableOpacity: 'TouchableOpacity', FlatList: 'FlatList',
      StyleSheet: { create: styles => styles }, Dimensions: { get: () => ({ width: 393 }) },
    };
    if (id.endsWith('/colors')) return { background: {}, border: {}, error: {}, text: {}, shadow: {} };
    throw new Error('Unexpected dependency ' + id);
  }, exports);
  return exports.default;
}
