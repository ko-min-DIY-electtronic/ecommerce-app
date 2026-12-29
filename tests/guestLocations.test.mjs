import assert from 'node:assert/strict';
import test from 'node:test';
import { guestLocations, editGuest, validateGuest, guestPhone } from '../utils/guestCheckout.mjs';
import { loadJsx } from './helpers/loadJsx.mjs';

const zones = [
  { _id: '1', city: 'A', township: 'North' },
  { _id: '2', city: 'B', township: 'West' },
  { _id: '3', city: 'A', township: 'South' },
];
const values = { name: 'Guest', phone: '+95 9 000 000 000', city: 'A', township: 'North', fullAddress: 'Road' };
const options = guestLocations(zones, 'A');

test('guest delivery list groups reachable townships, drops malformed rows and duplicates', () => {
  assert.deepEqual(guestLocations([...zones, null, {}, zones[0], { city: 'B', township: 'South' }], 'A'),
    { cities: ['A', 'B'], townships: ['North', 'South'] });
  assert.deepEqual(guestLocations(zones, '').townships, []);
  assert.deepEqual(guestLocations([], 'A'), { cities: [], townships: [] });
});

test('changing city clears only township, keeping the same city retains the selection', () => {
  assert.deepEqual(editGuest(values, 'city', 'A'), values);
  const next = editGuest(values, 'city', 'B');
  assert.deepEqual(next, { ...values, city: 'B', township: '' });
  assert.ok(validateGuest(next, guestLocations(zones, 'B')).township);
  assert.ok(validateGuest(values, guestLocations(zones.slice(1), 'A')).township);
  assert.ok(validateGuest(values, guestLocations([], 'A')).city);
  assert.deepEqual(validateGuest(values, options), {});
});

test('blank text, invalid numbers and excessive lengths are rejected before lookup', () => {
  for (const [key, value] of [['name', '   '], ['name', 'x'.repeat(81)], ['phone', '1234'],
    ['phone', 'x'.repeat(31)], ['fullAddress', '  '], ['fullAddress', 'x'.repeat(301)]]) {
    assert.deepEqual(Object.keys(validateGuest(editGuest(values, key, value), options)), [key]);
  }
  assert.deepEqual(validateGuest({ ...values, name: 'x'.repeat(80), fullAddress: 'y'.repeat(300),
    phone: '၀၉၀၀၀၀၀၀၀၀၀' }, options), {});
  assert.equal(guestPhone(values.phone), '09000000000');
});

test('location picker locks when empty and returns selected option without navigation', () => {
  const Picker = loadJsx('components/checkout/GuestLocationPicker.jsx', {
    react: { useState: () => [true, () => {}] },
    'react-native': { View: 'View', Text: 'Text', Modal: 'Modal', Pressable: 'Pressable',
      FlatList: 'FlatList', StyleSheet: { create: s => s } },
    '@expo/vector-icons/Ionicons': 'Icon',
    '../../constants/colors': { colors: { text: {}, border: {}, background: {}, error: {} } },
  });
  assert.ok(Picker({ options: [] }).props.children[1].props.disabled);
  let selected;
  const picker = Picker({ options: options.cities, onSelect: v => { selected = v; } });
  const modal = picker.props.children[3];
  const list = modal.props.children.props.children[1].props.children[1];
  list.props.renderItem({ item: 'A' }).props.onPress();
  assert.equal(selected, 'A');
});
