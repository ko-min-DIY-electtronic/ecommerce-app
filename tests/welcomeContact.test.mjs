import { compileModule } from './helpers/cartFixture.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadJsx } from './helpers/loadJsx.mjs';

function welcome(openURL) {
  const alerts = [];
  const colors = { text: {}, background: {} };
  const Screen = loadJsx('app/auth/onboarding.jsx', {
    '../../utils/storeDialer': compileModule('utils/storeDialer.ts')({
      'react-native': { Linking: { openURL }, Alert: { alert: (...args) => alerts.push(args) } },
    }),
    react: { useRef: current => ({ current }) },
    'react-native': {
      StyleSheet: { create: value => value }, Alert: { alert: (...args) => alerts.push(args) },
      Linking: { openURL }, Pressable: 'Pressable', Text: 'Text', Image: 'Image',
      ScrollView: 'ScrollView', View: 'View',
    },
    '@expo/vector-icons': { Feather: 'Icon' },
    'expo-router': {}, '../../store/authStore': { useAuthStore: () => ({}) },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    '../components/Button': 'Button', '../../constants/colors': { colors },
    '../../assets/images/komin.jpg': 1,
  });
  const [intro, contact, buttons] = Screen().props.children.props.children;
  assert.ok(intro);
  assert.equal(buttons.props.children.length, 3);
  assert.equal(contact.type, 'Pressable');
  assert.equal(contact.props.accessibilityRole, 'button');
  assert.match(contact.props.accessibilityLabel, /09 665 055 889/);
  return { press: contact.props.onPress, alerts };
}

test('Welcome opens the shop number once while the dialer request is pending', async () => {
  const urls = [];
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const { press, alerts } = welcome(url => { urls.push(url); return pending; });
  const attempts = [press(), press(), press()];
  assert.deepEqual(urls, ['tel:09665055889']);
  finish();
  await Promise.all(attempts);
  assert.deepEqual(alerts, []);
});

test('when dialing fails the number stays readable and a new tap can retry', async () => {
  let attempts = 0;
  const { press, alerts } = welcome(async () => {
    if (++attempts === 1) throw new Error('No handler');
  });
  await press();
  assert.deepEqual(alerts, [['ဖုန်းခေါ်မျက်နှာပြင် ဖွင့်မရပါ။', 'ဆိုင်ဖုန်း 09 665 055 889']]);
  await press();
  assert.equal(attempts, 2);
  assert.equal(alerts.length, 1);
});
