import assert from 'node:assert/strict';
import test from 'node:test';
import { loadJsx } from './helpers/loadJsx.mjs';
import * as availability from '../utils/productAvailability.mjs';
import { collectProducts, readPage } from '../utils/catalogPages.mjs';

const memo = component => component;
const paths = [];
const ProductCard = loadJsx('app/components/ProductCard.jsx', {
  react: { memo },
  'expo-router': { router: { push: path => paths.push(path) } },
  '../../components/RemoteImage': 'Image',
  '../../utils/productAvailability.mjs': availability,
});

const Grid = loadJsx('components/SearchProductGrid.jsx', {
  react: { memo },
  '../app/components/ProductCard': ProductCard,
  './CatalogFooter': 'Footer',
});

const item = {
  _id: 'internal-id', productCode: 'P-1', name: 'LM2596 Module',
  retailUnitPrice: 5000, isDiscounted: true, discountPercentage: 10,
};

function renderSearchCard(product) {
  const page = readPage({ data: [product] }, 1);
  const list = Grid({ products: collectProducts([page], 'lm2596') }).props;
  const card = list.renderItem({ item: list.data[0] }).props.children;
  return card.type(card.props).props.children;
}

test('refreshed search data updates one product independently of discounts and missing images', () => {
  for (const [stockQuantity, onSale, label, text] of [
    [5, true],
    [0, false, 'ပစ္စည်းပြတ်နေပါသည်', 'ပစ္စည်းပြတ်\nနေပါသည်'],
    [5, false, 'လက်ရှိ ဝယ်ယူမရပါ', 'လက်ရှိ\nဝယ်ယူမရပါ'],
    [5, true],
    [null, false],
  ]) {
    const [content] = renderSearchCard({ ...item, stockQuantity, onSale });
    const [image, info] = content.props.children;
    const [remote, overlay] = image.props.children;
    assert.equal(remote.type, 'Image');
    assert.equal(overlay?.props.children.props.children, text);
    if (label) assert.equal(overlay.props.pointerEvents, 'none');
    const prices = [4500, 5000].map(value => 'MMK ' + value.toLocaleString());
    assert.deepEqual(info.props.children[1].props.children.map(node => node.props.children), prices);
    assert.equal(content.props.accessibilityLabel, [item.name, label, ...prices].filter(Boolean).join(', '));
  }
});

test('both controls still open details for unavailable items using their product code', () => {
  const buttons = renderSearchCard({ ...item, stockQuantity: 0, onSale: true });
  for (const button of buttons) button.props.onPress();
  assert.deepEqual(paths, ['/product/P-1', '/product/P-1']);

  const custom = [];
  const card = ProductCard({
    id: 'P-2', name: 'USB', price: 3000, stockQuantity: 2, onSale: false,
    onPress: code => custom.push(code),
  });
  for (const button of card.props.children) button.props.onPress();
  assert.deepEqual(custom, ['P-2', 'P-2']);
});

function findList(node) {
  if (node?.type === 'FlatList') return node.props;
  const children = node?.props?.children;
  if (Array.isArray(children)) return children.map(findList).find(Boolean);
  if (children) return findList(children);
}

// Exercise each list's renderItem and the banner response mapping with a mock first load.
for (const path of [
  'app/components/ProductSection.jsx', 'app/section/[tag].jsx',
  'app/collection/[category].jsx', 'app/new-arrivals.jsx', 'app/banner/[id].jsx',
]) {
  test(path + ' forwards stock and sale flags without defaulting missing fields', async () => {
    const products = [
      { ...item, stockQuantity: 0, onSale: true },
      { ...item, stockQuantity: 3, onSale: false },
      { ...item },
    ].map((row, i) => ({ ...row, _id: String(i), productCode: 'P-' + i }));
    const state = [];
    const effects = [];
    let index = 0;
    const deps = {
      react: {
        memo, useCallback: fn => fn, useEffect: fn => effects.push(fn),
        useState(initial) {
          const key = index++;
          if (!(key in state)) state[key] = initial;
          return [state[key], value => { state[key] = value; }];
        },
      },
      'expo-router': { useLocalSearchParams: () => ({ id: 'b', category: 'parts', tag: 'new' }) },
      'react-native-safe-area-context': { SafeAreaView: 'SafeArea', useSafeAreaInsets: () => ({ top: 0 }) },
      '@expo/vector-icons': { Ionicons: 'Icon' },
      'react-native-toast-message': { show: assert.fail },
      '../../utils/getSectionTitle': () => 'New',
      '../../services/banners/getBannerById': async () => ({
        success: true, data: { status: 'success', data: { stockIds: products } },
      }),
    };
    for (const prefix of ['../', '../../']) {
      deps[prefix + 'hooks/useCatalog'] = { useCatalog: () => ({ products, footer: {} }) };
      deps[prefix + 'components/CatalogFooter'] = 'Footer';
    }
    for (const prefix of ['./', './components/', '../components/']) {
      deps[prefix + 'ProductCard'] = ProductCard;
      for (const view of ['Button', 'PageHeader', 'SearchBar', 'LoadingState']) deps[prefix + view] = view;
    }
    const Screen = loadJsx(path, deps);
    Screen({});
    for (const effect of effects) effect();
    await Promise.resolve();
    index = 0;
    const list = findList(Screen({}));
    assert.equal(list.data.length, products.length);
    list.data.forEach((row, i) => {
      const card = list.renderItem({ item: row }).props.children;
      assert.equal(card.type, ProductCard);
      assert.equal(card.props.stockQuantity, products[i].stockQuantity);
      assert.equal(card.props.onSale, products[i].onSale);
    });
  });
}
