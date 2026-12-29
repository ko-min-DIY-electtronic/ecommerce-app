import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { canReorder, filterOrders, orderDate, orderStatuses, statusLabel } from '../../utils/orderHistory.mjs';
import colors from '../../constants/colors';
import PageHeader from '../../app/components/PageHeader';

const filters = [['all', 'အားလုံး'], ...orderStatuses];
const keyForOrder = order => order._id;
const empty = [];

const OrderCard = memo(function OrderCard({ order, onReorder, onDetail }) {
  return (
    <View style={styles.orderCard}>
      <View style={styles.orderInfo}>
        <View style={styles.orderHeader}>
          <View style={styles.orderIcon}>
            <Ionicons name="bag-outline" size={20} color="#000000" />
          </View>
          <View style={styles.content}>
            <Text style={styles.orderDate}>{order.unavailable || order.missingDate ? '#' + order._id : orderDate(order.createdAt) + ' မှ အော်ဒါ'}</Text>
            {order.courier && <Text>ပို့ခကို ပို့ဆောင်သူထံ ပေးရန်</Text>}
            <Text style={styles.orderStatus}>{order.unavailable ? 'အော်ဒါအခြေအနေ ရယူမရပါ။' : statusLabel(order.status)}</Text>
          </View>
        </View>
        <View style={styles.orderActions}>
          {onReorder && canReorder(order) && (
            <Pressable style={styles.reorderButton} onPress={() => onReorder(order._id)}>
              <Text style={styles.reorderButtonText}>အော်ဒါ ပြန်မှာမယ်</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.detailsButton}
            onPress={() => onDetail(order._id)}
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

export default function HistoryList({ query, onReorder, onDetail, onBackPress, children }) {
  const { data = empty, isPending, isError, isRefetching, refetch } = query;
  const [filter, setFilter] = useState('all');
  const list = useRef(null);
  const orders = useMemo(() => filterOrders(data, filter), [data, filter]);
  const refresh = () => refetch({ cancelRefetch: false });

  const renderOrder = useCallback(({ item }) =>
    <OrderCard order={item} onReorder={onReorder} onDetail={onDetail} />, [onReorder, onDetail]);

  return (
    <SafeAreaView style={styles.container}>
      {children}
      <PageHeader title="အော်ဒါ အနှစ်ချုပ်" showBackButton={true} onBackPress={onBackPress} />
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
