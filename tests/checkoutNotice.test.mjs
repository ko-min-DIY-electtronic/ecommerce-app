import assert from 'node:assert/strict';
import test from 'node:test';
import { reviewCart } from '../utils/checkoutReview.mjs';
import { loadJsx } from './helpers/loadJsx.mjs';

const CourierNotice = loadJsx('components/CourierNotice.jsx', { react: {} });
const title = 'Delivery ပို့ဆောင်ခ ထည့်မတွက်ထားပါ။';
const instructions = 'ပစ္စည်းလက်ခံချိန်တွင် ပို့ဆောင်ခနှင့် ဝန်ပိုကြေးရှိပါက ထိုကြေးကိုပါ ပို့ဆောင်သူထံ တိုက်ရိုက်ပေးချေပါ။';

function text(node) {
  if (Array.isArray(node)) return node.map(text).join('');
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (!node) return '';
  if (node.type === CourierNotice) return text(CourierNotice(node.props));
  const { children, ListHeaderComponent, ListFooterComponent } = node.props;
  return text(children) + text(ListHeaderComponent) + text(ListFooterComponent);
}

test('payment selection, success and order details keep the original notice', () => {
  assert.equal(text(CourierNotice({})), 'ပစ္စည်းဖိုးတွင် ပို့ဆောင်ခ မပါဝင်ပါ။ ' + instructions);
});

const items = [{ id: 'p', name: 'LM2596 Module', price: 4500, quantity: 10, unitWeight: 0.1 }];
let checkoutData;
const deps = {
  '../constants/colors': { background: {}, border: {}, button: {}, text: {} },
  react: { useState: value => [value], useRef: current => ({ current }), useMemo: fn => fn(), useCallback: fn => fn },
  'expo-router': { useRouter: () => ({}), useFocusEffect() {} },
  'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
  '../store/cartStore': { useCartStore: select => select({ items }) },
  '../store/checkoutStore': { useCheckoutStore: select => select({ checkoutData }) },
  '../store/authStore': { useAuthStore: () => ({}) },
  '../utils/checkoutReview.mjs': { reviewCart },
  '../components/CourierNotice': CourierNotice,
  '../components/CheckoutItemRow': 'Item', './components/PageHeader': 'Header',
  '../hooks/useAddresses': { useAddressesChanged() {} },
  '../hooks/useStockReview': { useStockReview: () => ({}) },
  '../services/order/checkoutFlow': {}, '../utils/storefrontPayment': {},
  '../components/StockReview': 'Review', './components/OrderLoadingModal': 'Loading',
  './components/DeliveryZoneErrorModal': 'ErrorModal', 'expo-web-browser': {},
  'react-native-toast-message': {}, '@expo/vector-icons': { Ionicons: 'Icon' },
  '@expo/vector-icons/MaterialCommunityIcons': 'Icon', '../assets/images/kpay.png': 1,
};
const Step2 = loadJsx('app/checkout-step2.jsx', deps);
const Step4 = loadJsx('app/checkout-step4.jsx', deps);

for (const policyVersion of [1, 2]) {
  test('both order summaries match delivery policy ' + policyVersion + ' for COD and KBZPay', () => {
    const addressInfo = { deliveryZone: 'zone', policyVersion, deliveryFee: 3000, additionalWeightCharge: 1000 };
    for (const selectedMethod of ['cash-on-delivery', 'prepayment']) {
      checkoutData = {
        addressInfo, ...reviewCart(items, addressInfo), contactInfo: { phoneNumber: 'buyer-number' },
        paymentInfo: { selectedMethod, paymentType: selectedMethod === 'prepayment' ? 'kbzpay' : 'cash' },
      };
      const confirmation = text(Step4());
      assert.ok(confirmation.includes('buyer-number'));
      assert.ok(confirmation.includes(selectedMethod === 'prepayment' ? 'ငွေကြိုရှင်း' : 'အိမ်အရောက်ငွေချေ'));
      for (const screen of [text(Step2()), confirmation]) {
        assert.doesNotMatch(screen.replaceAll(' ', ''), /09665055889/);
        if (policyVersion === 2) {
          assert.equal(screen.split(title).length, 2);
          assert.ok(screen.includes(title + instructions));
          assert.match(screen, /ပစ္စည်းဖိုး စုစုပေါင်းMMK 45,000/);
          assert.doesNotMatch(screen, /MMK (0|3,000|48,000)|အခမဲ့/);
        } else {
          assert.ok(!screen.includes(title) && !screen.includes(instructions));
          assert.match(screen, /ပို့ဆောင်ခMMK 3,000စုစုပေါင်းMMK 48,000/);
        }
      }
    }
  });
}

test('a missing delivery zone shows the review error instead of a courier notice', () => {
  checkoutData = { addressInfo: { policyVersion: 2 } };
  const screen = text(Step2());
  assert.match(screen, /အတည်မပြုနိုင်ပါ/);
  assert.ok(!screen.includes(title));
});
