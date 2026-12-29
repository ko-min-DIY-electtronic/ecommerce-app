import assert from 'node:assert/strict';
import test from 'node:test';
import { loadJsx } from './helpers/loadJsx.mjs';

const Form = loadJsx('components/checkout/GuestCheckoutForm.jsx', {
  react: { useRef: () => ({ current: null }), useState: value => [value, () => {}] },
  'react-native': { Pressable: 'Pressable', TextInput: 'TextInput', View: 'View', Text: 'Text',
    StyleSheet: { create: value => value } },
  '@expo/vector-icons/Ionicons': 'Icon',
  '../../constants/colors': { colors: { text: { tertiary: '#666666' }, border: {}, background: {}, error: {} } },
});

function nodes(element) {
  if (Array.isArray(element)) return element.flatMap(nodes);
  if (!element?.props) return [element];
  if (typeof element.type === 'function') return nodes(element.type(element.props));
  return [element, ...nodes(element.props.children)];
}

function render(options) {
  return nodes(Form({
    values: { name: '', phone: '', fullAddress: 'Road' }, children: 'location', ...options,
  }));
}

test('guest fields expose contact keyboards, readable hints and multiline address limits', () => {
  const edits = [];
  const fields = render({ onChange: (...edit) => edits.push(edit) });
  const inputs = fields.filter(node => node?.type === 'TextInput').map(node => node.props);
  assert.deepEqual(inputs.map(i => i.maxLength), [80, 30, 300]);
  assert.equal(inputs[1].keyboardType, 'phone-pad');
  assert.equal(inputs[2].multiline, true);
  assert.equal(inputs[2].value, 'Road');
  assert.ok(fields.includes(4));
  for (const field of inputs) {
    assert.ok(field.editable && field.placeholder && field.accessibilityLabel);
    assert.equal(field.placeholderTextColor, '#666666');
    field.onChangeText('edit');
  }
  assert.deepEqual(edits, [['name', 'edit'], ['phone', 'edit'], ['fullAddress', 'edit']]);
});

test('inline field errors are visible and controls lock during verification', () => {
  const fields = render({ busy: true, errors: { phone: 'invalid phone' } });
  assert.ok(fields.includes('invalid phone'));
  assert.ok(fields.filter(n => n?.type === 'TextInput').every(n => !n.props.editable));
});
