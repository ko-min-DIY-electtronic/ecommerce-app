import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { getOrderDetail } from '../services/order/getOrderDetail';
import handleGetProductById from '../services/products/getProductById';
import { useCartStore } from '../store/cartStore';
import Toast from 'react-native-toast-message';
import { useOrderHistory } from '../hooks/useOrders';
import { canReorder, filterOrders, orderDate, orderStatuses, statusLabel } from '../utils/orderHistory.mjs';
import colors from '../constants/colors';
import PageHeader from './components/PageHeader';

const filters = [['all', 'အားလုံး'], ...orderStatuses];
const keyForOrder = order => order._id;
const empty = [];

const OrderCard = memo(function OrderCard({ order, onReorder }) {
  return (
    <View style={styles.orderCard}>
      <View style={styles.orderInfo}>
        <View style={styles.orderHeader}>
          <View style={styles.orderIcon}>
            <Ionicons name="bag-outline" size={20} color="#000000" />
          </View>
          <View style={styles.content}>
            <Text style={styles.orderDate}>{orderDate(order.createdAt)} မှ အော်ဒါ</Text>
            <Text style={styles.orderStatus}>{statusLabel(order.status)}</Text>
          </View>
        </View>
        <View style={styles.orderActions}>
          {canReorder(order) && (
            <Pressable style={styles.reorderButton} onPress={() => onReorder(order._id)}>
              <Text style={styles.reorderButtonText}>အော်ဒါ ပြန်မှာမယ်</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.detailsButton}
            onPress={() => router.push(`/order-detail/${order._id}`)}
          >
            <Text style={styles.detailsButtonText}>အော်ဒါ အသေးစိတ်</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
});

function LoadingOrders() {
  return (
    <View accessibilityLabel="အော်ဒါ မှတ်တမ်း ရယူနေဆဲ">
      {[1, 2, 3].map(key => (
        <View key={key} style={styles.orderCard}>
          <View style={styles.orderIcon} />
          <View style={styles.content}>
            <View style={styles.placeholder} />
            <View style={[styles.placeholder, { width: '55%' }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function OrderHistory() {
  const { query, signedIn, session } = useOrderHistory();
  if (!signedIn) return <Redirect href="/auth/login" />;
  return <HistoryList key={session} query={query} />;
}

function HistoryList({ query }) {
  const { data = empty, isPending, isError, isRefetching, refetch } = query;
  const [filter, setFilter] = useState('all');
  const list = useRef(null);
  const orders = useMemo(() => filterOrders(data, filter), [data, filter]);
  const refresh = () => refetch({ cancelRefetch: false });
  const addItem = useCartStore(state => state.addItem);
  const handleReorder = useCallback(async (orderId) => {
    const session = useCartStore.getState().session;
    try {
      // console.log('Starting reorder for orderId:', orderId);
      Toast.show({
        type: 'info',
        text1: 'လုပ်ဆောင်နေပါသည်',
        text2: 'ပစ္စည်းများကို cart ထဲသို့ ထည့်နေပါသည်...',
        autoHide: false,
      });

      const orderResponse = await getOrderDetail(orderId);
      // console.log('Order Details Response:', orderResponse);

      if (session !== useCartStore.getState().session) return Toast.hide();
      if (!orderResponse.success || !orderResponse.data) {
        throw new Error(
          orderResponse.message || 'Failed to fetch order details',
        );
      }

      const products = orderResponse.data.products;
      // console.log('Products to reorder:', products);

      let addedCount = 0;

      // Add each product to cart
      for (const item of products) {
        try {
          // console.log(`Fetching details for stockId: ${item.productCode}`);
          // Fetch full product details to get current price and images
          const productResponse = await handleGetProductById(item.productCode);

          if (session !== useCartStore.getState().session) return Toast.hide();
          if (productResponse.success && productResponse.data) {
            // Check structured data based on ProductDetail usage: result.data.data.data
            const productData =
              productResponse.data.data?.data || productResponse.data.data;
            // console.log(`Product data for ${item.productCode}:`, productData);

            if (productData) {
              const cartItem = {
                id: productData._id,
                productCode: productData.productCode || productData._id,
                name: productData.name,
                price: productData.retailUnitPrice,
                image:
                  productData.images?.[0]?.url ||
                  'https://pub-e2d317c977e5422bbf6be2feb6800a10.r2.dev/komin.jpg',
                retailUnitPrice: productData.retailUnitPrice,
                wholeSale: productData.wholeSale || [],
                unitWeight: productData.unitWeight || 0,
              };

              const qty = Number(item.quantity) || 1;
              // console.log('Adding to cart:', cartItem, 'Quantity:', qty);

              addItem(cartItem, qty);
              addedCount++;
            }
          } else {
            console.warn(`Could not fetch details for product ${item.stockId}`);
          }
        } catch (itemErr) {
          console.error(`Error adding item ${item.stockId} to cart:`, itemErr);
        }
      }

      Toast.hide();

      if (addedCount > 0) {
        Toast.show({
          type: 'success',
          text1: 'အောင်မြင်ပါသည်',
          text2: `${addedCount} မျိုးကို cart ထဲသို့ ထည့်ပြီးပါပြီ`,
        });

        setTimeout(() => {
          if (session === useCartStore.getState().session) router.push('/(tabs)/cart');
        }, 100);
      } else {
        throw new Error('No products could be added to the cart.');
      }
    } catch (err) {
      console.error('Reorder error:', err);
      Toast.hide();
      Toast.show({
        type: 'error',
        text1: 'အမှားဖြစ်သွားပါသည်',
        text2: err.message || 'ပြန်လည်မှာယူရန် အဆင်မပြေပါ',
      });
    }
  }, [addItem]);

  const renderOrder = useCallback(({ item }) =>
    <OrderCard order={item} onReorder={handleReorder} />, [handleReorder]);

  return (
    <SafeAreaView style={styles.container}>
      <PageHeader title="အော်ဒါ အနှစ်ချုပ်" showBackButton={true} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {filters.map(([key, label]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: key === filter }}
              style={[styles.filter, key === filter && styles.selected]}
              onPress={() => {
                if (key === filter) return;
                setFilter(key);
                list.current?.scrollToOffset({ offset: 0, animated: false });
              }}
            >
              <Text style={[styles.filterText, key === filter && styles.selectedText]}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <FlatList
        ref={list}
        style={styles.content}
        data={orders}
        renderItem={renderOrder}
        keyExtractor={keyForOrder}
        contentContainerStyle={styles.orderListContainer}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        refreshing={isRefetching}
        onRefresh={refresh}
        ListHeaderComponent={isError ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>
              {data.length ? 'အော်ဒါစာရင်း အသစ်မရသေးပါ။ ယခင်စာရင်းကို ပြထားပါတယ်။' : 'အော်ဒါ မှတ်တမ်း ရယူမရပါ။'}
            </Text>
            <Pressable style={styles.retryButton} onPress={refresh}>
              <Text style={styles.retryButtonText}>ပြန်စစ်မယ်</Text>
            </Pressable>
          </View>
        ) : null}
        ListEmptyComponent={isPending ? <LoadingOrders /> : !isError ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="bag-outline" size={48} color="#666666" />
            <Text style={styles.emptyText}>
              {data.length ? 'ဒီအခြေအနေနဲ့ ကိုက်ညီတဲ့ အော်ဒါမရှိပါ။' : 'အော်ဒါ မရှိပါ။'}
            </Text>
          </View>
        ) : null}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary },
  content: { flex: 1 },
  filters: { paddingHorizontal: 20, paddingVertical: 12, gap: 8 },
  filter: {
    paddingHorizontal: 14, minHeight: 44, borderRadius: 22, justifyContent: 'center',
    borderColor: colors.border.light, borderWidth: 1,
  },
  selected: { backgroundColor: '#111111', borderColor: '#111111' },
  filterText: { fontSize: 13, fontFamily: 'NotoSansMyanmar-Regular', color: colors.text.primary },
  selectedText: { color: '#FFFFFF' },
  placeholder: { height: 14, borderRadius: 6, backgroundColor: '#EFEFEF', marginVertical: 6 },

  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  orderIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },
  orderInfo: {
    flex: 1,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  orderDate: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000000',
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  orderStatus: {
    fontSize: 12,
    color: '#666666',
    marginTop: 2,
  },
  orderActions: {
    flexDirection: 'row',
    gap: 10,
  },
  reorderButton: {
    flex: 1,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    justifyContent: 'center',
    paddingHorizontal: 16,
    minHeight: 44,
    borderRadius: 50,
  },
  reorderButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#000000',
    textAlign: 'center',
  },
  detailsButton: {
    backgroundColor: '#000000',
    paddingHorizontal: 16,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 50,
    flex: 1,
  },
  detailsButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  orderListContainer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    flexGrow: 1,
  },
  errorContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#FF6B6B',
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#000000',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666666',
    marginTop: 16,
  },
});
