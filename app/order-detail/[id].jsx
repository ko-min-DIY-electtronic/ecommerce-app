import CourierNotice from '../../components/CourierNotice';
import { memo, useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import PageHeader from '../components/PageHeader';
import colors from '../../constants/colors';
import { useOrderDetail } from '../../hooks/useOrders';
import { useCheckoutStore } from '../../store/checkoutStore';
import { useCartStore } from '../../store/cartStore';
import { orderDate, statusLabel } from '../../utils/orderHistory.mjs';
import { lineAmount, orderSummary, paymentInfo } from '../../utils/orderDetail.mjs';
import { KPAY } from '../../utils/checkoutSubmission.mjs';

const money = value => value == null ? '—' : 'MMK ' + value.toLocaleString();
const keyForItem = (item, index) => (item?.stockId ?? '') + '-' + index;

function Row({ label, value, bold }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, bold && styles.bold]}>{label}</Text>
      <Text selectable style={[styles.value, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

const OrderLine = memo(function OrderLine({ item, showPrice }) {
  return (
    <View style={styles.item}>
      <View style={styles.column}>
        <Text style={styles.text}>{item?.name || item?.productCode || 'ပစ္စည်းအမည် မရှိပါ'}</Text>
        <Text style={styles.label}>
          {Number.isSafeInteger(Number(item?.quantity)) && Number(item.quantity) > 0 ? item.quantity : '—'} ခု
          {showPrice && item.isDiscounted ? '   −' + item.discountPercentage + '%' : ''}
        </Text>
      </View>
      {showPrice && <Text style={styles.value}>{money(lineAmount(item))}</Text>}
    </View>
  );
});

function Action({ children, onPress }) {
  return (
    <Pressable accessibilityRole="button" style={styles.button} onPress={onPress}>
      <Text style={styles.buttonText}>{children}</Text>
    </Pressable>
  );
}

function Receipt({ order, owner, session, query, retry }) {
  const draft = useCheckoutStore(state => state.checkoutData);
  const payment = paymentInfo(order, owner, draft);
  const bill = useMemo(() => orderSummary(order), [order]);
  const checkPayment = () => {
    const cart = useCartStore.getState();
    if (cart.session === session && cart.owner === owner &&
        paymentInfo(order, owner, useCheckoutStore.getState().checkoutData).canCheck) {
      router.push('/payment_result');
    }
  };
  return (
    <FlatList
      contentContainerStyle={styles.list}
      data={bill.products}
      keyExtractor={keyForItem}
      initialNumToRender={8}
      windowSize={5}
      refreshing={query.isRefetching}
      onRefresh={retry}
      renderItem={({ item }) => <OrderLine item={item} showPrice={bill.showLineTotals} />}
      ListHeaderComponent={(
        <View style={styles.section}>
          {query.isError && <>
            <Text style={styles.text}>အသစ်ရယူမရပါ။ ယခင်အချက်အလက်ကို ပြထားပါတယ်။</Text>
            <Action onPress={retry}>ပြန်စစ်မယ်</Action>
          </>}
          <Row label="အော်ဒါအခြေအနေ" value={statusLabel(order.status)} bold />
          <Row label="အော်ဒါနံပါတ်" value={order._id} />
          <Row label="ငွေချေနည်း" value={payment.label} />
          {order.paymentMethod === KPAY && (
            <Row label="ငွေပေးချေမှု" value={payment.verified ? 'ငွေဝင်ပြီး' : 'ငွေဝင်ကြောင်း အတည်မပြုနိုင်သေးပါ'} />
          )}
          {payment.canCheck && <Action onPress={checkPayment}>ငွေချေမှု ပြန်စစ်မယ်</Action>}
          <Text style={styles.heading}>ဝယ်ယူထားသော ပစ္စည်းများ</Text>
        </View>
      )}
      ListEmptyComponent={<Text style={styles.text}>ပစ္စည်းစာရင်း မရရှိပါ။</Text>}
      ListFooterComponent={(
        <View style={styles.section}>
          <Text style={styles.heading}>အော်ဒါ အကျဉ်းချုပ်</Text>
          <Row label="ပစ္စည်းဖိုး" value={money(bill.subtotal)} />
          {bill.courier ? (
            <>
              <CourierNotice />
              <Row label="ဆိုင်သို့ ပေးပြီးငွေ" value={money(bill.paid)} />
              {payment.verified && order.paymentMethod === KPAY && (
                <Text style={styles.text}>ပစ္စည်းဖိုး ထပ်ပေးရန် မလိုပါ။</Text>
              )}
            </>
          ) : <Row label="ပို့ဆောင်ခ" value={money(bill.shipping)} />}
          {bill.extra > 0 && <Row label="ဝန်ပိုကြေး" value={money(bill.extra)} />}
          {bill.weight > 0 && <Row label="အလေးချိန်" value={bill.weight + ' kg'} />}
          {bill.tax > 0 && <Row label="အခွန်" value={money(bill.tax)} />}
          {bill.discount > 0 && <Row label="လျှော့ငွေ" value={'−' + money(bill.discount)} />}
          <Row label={bill.courier ? "ပစ္စည်းဖိုး စုစုပေါင်း" : "စုစုပေါင်း"} value={money(bill.total)} bold />
        </View>
      )}
    />
  );
}

export default function OrderDetail() {
  const { id } = useLocalSearchParams();
  const { query, signedIn, valid, owner, session } = useOrderDetail(id);
  if (!signedIn) return <Redirect href="/auth/login" />;
  const date = orderDate(query.data?.createdAt);
  const retry = () => query.refetch({ cancelRefetch: false });
  return (
    <SafeAreaView style={styles.container}>
      <PageHeader title={date ? date + ' မှ အော်ဒါ' : 'အော်ဒါ အသေးစိတ်'} sticky={false} showBackButton />
      {query.data ? (
        <Receipt key={id} order={query.data} owner={owner} session={session} query={query} retry={retry} />
      ) : (
        <View style={styles.center}>
          {valid && query.isLoading ? <ActivityIndicator size="large" color={colors.button.primary} /> : <>
            <Text style={styles.text}>အော်ဒါအသေးစိတ် ရယူမရပါ။</Text>
            {valid && <Action onPress={retry}>ပြန်စစ်မယ်</Action>}
          </>}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background.primary },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  section: { gap: 12, paddingVertical: 16 },
  heading: { color: colors.text.primary, fontSize: 17, fontWeight: '600', marginTop: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.border.light,
  },
  column: { flex: 1 },
  label: { color: '#626262', flexShrink: 1, fontSize: 14 },
  text: { color: colors.text.primary, fontSize: 15 },
  value: { color: colors.text.primary, fontSize: 14, textAlign: 'right', maxWidth: '58%' },
  bold: { fontSize: 16, color: colors.text.primary, fontWeight: '600' },
  button: { backgroundColor: '#111111', borderRadius: 24, padding: 12, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 14 },
});
