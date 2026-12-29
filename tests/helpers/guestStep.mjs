import { loadJsx } from './loadJsx.mjs';
import * as helpers from '../../utils/guestCheckout.mjs';
import * as delivery from '../../utils/checkoutDelivery.mjs';

// Shallow-render Step 1 against the real fixture stores, reusing hooks between field edits.
export function guestStep(app, service, query) {
  const paths = [];
  const hooks = [];
  let index, cleanup;
  const state = initial => {
    const slot = index++;
    if (!(slot in hooks)) hooks[slot] = typeof initial === 'function' ? initial() : initial;
    return [hooks[slot], update => {
      hooks[slot] = typeof update === 'function' ? update(hooks[slot]) : update;
    }];
  };
  const selector = getState => Object.assign(fn => fn(getState()), { getState });
  const Step = loadJsx('app/checkout-step1.jsx', {
    react: {
      useState: state, useRef: current => state({ current })[0],
      useEffect: () => {}, useCallback: fn => fn, useMemo: fn => fn(),
    },
    'react-native': {
      StyleSheet: { create: s => s }, Keyboard: { dismiss() {} }, View: 'View', Text: 'Text',
      TouchableOpacity: 'Action', Pressable: 'Pressable', ScrollView: 'ScrollView',
    },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
    'expo-router': {
      useFocusEffect: fn => { cleanup ??= fn(); },
      useRouter: () => ({ push: route => paths.push(route) }),
    },
    '@expo/vector-icons/Ionicons': 'Icon',
    '@expo/vector-icons/MaterialCommunityIcons': 'Icon',
    '@expo/vector-icons/MaterialIcons': 'Icon',
    '@tanstack/react-query': { useQuery: opts => { query.enabled = opts.enabled; return query; } },
    '../constants/colors': { colors: { text: {}, background: {}, button: {}, border: {} } },
    '../services/order/guest': service,
    '../services/delivery/getDeliveryZone': {}, '../services/delivery/getDeliveries': {},
    '../utils/guestCheckout.mjs': helpers, '../utils/checkoutDelivery.mjs': delivery,
    '../hooks/useAddresses': { useAddresses: () => ({ focused: true, addresses: [] }) },
    '../store/cartStore': { useCartStore: selector(app.cart) },
    '../store/authStore': { useAuthStore: selector(app.useAuthStore.getState) },
    '../store/checkoutStore': { useCheckoutStore: selector(app.checkout) },
    '../components/checkout/GuestCheckoutForm': 'Form',
    '../components/checkout/GuestLocationPicker': 'Picker',
    './components/PageHeader': 'Header', './components/DeliveryZoneErrorModal': 'Modal',
  });
  function render() {
    index = 0;
    const step = Step();
    const tree = step.type(step.props);
    const nodes = [];
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node?.props) return;
      nodes.push(node);
      visit(node.props.children);
    }
    visit(tree);
    const find = type => nodes.filter(n => n.type === type).map(n => n.props);
    return {
      form: find('Form')[0], pickers: find('Picker'), action: find('Action').at(-1),
      presses: find('Pressable'), modal: find('Modal')[0], key: step.key,
    };
  }
  function fill() {
    const { form, pickers } = render();
    form.onChange('name', ' Guest ');
    form.onChange('phone', '၀၉ ၀၀၀ ၀၀၀ ၀၀၀');
    pickers[0].onSelect('X');
    render().pickers[1].onSelect('Y');
    form.onChange('fullAddress', ' Road ');
  }
  return { render, fill, paths, blur: () => cleanup() };
}
