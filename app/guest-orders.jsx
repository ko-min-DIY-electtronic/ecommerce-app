import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCartStore } from '../store/cartStore';
import { forgetReceipt, guestProgress, guestReceiptIds } from '../services/order/guest';
import { statusLabel } from '../utils/orderHistory.mjs';
import { colors } from '../constants/colors';
import PageHeader from './components/PageHeader';

function Receipt({ id, session, remove }) {
  const [row, setRow] = useState();
  const [run, setRun] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (run > 0) setRow(undefined);
    guestProgress(id, session).catch(() => null).then(data => { if (active) setRow(data); });
    return () => { active = false; };
  }, [id, session, run]));
  const forget = () => Alert.alert('ဒီစက်မှ ဖယ်မယ်', 'နောက်တစ်ကြိမ် ပြန်စစ်၍မရပါ။ ဆိုင်ရှိ အော်ဒါကို မဖျက်ပါ။', [
    { text: 'မဖယ်ပါ', style: 'cancel' },
    { text: 'ဖယ်မယ်', onPress: async () => {
      if (await forgetReceipt(id, session).catch(() => false)) remove();
      else Alert.alert('ထပ်စမ်းပါ');
    } },
  ]);
  return <View style={styles.card}>
    <Text selectable style={styles.link}>#{id}</Text>
    {row ? <>
      <Text>အော်ဒါ · {statusLabel(row.status)}</Text>
      <Text>ငွေချေမှု · {row.paymentReview ? 'ဆိုင်မှ ပြန်စစ်ရန်'
        : row.status === 'cancelled' ? 'ပယ်ဖျက်ပြီး'
        : row.paidAmount === row.finalAmount ? 'ငွေချေပြီး'
        : row.paymentMethod === 'cash-on-delivery' ? 'အိမ်အရောက် ရှင်းရန်' : 'KBZPay စောင့်နေသည်'}</Text>
      <Text>ပစ္စည်းဖိုး · {row.finalAmount.toLocaleString()} MMK</Text>
    </> : <Text>{row === undefined ? 'စစ်နေပါတယ်…' : 'အော်ဒါအမှတ်ဖြင့် ဆိုင်သို့ ဆက်သွယ်စစ်ဆေးပါ။'}</Text>}
    <View style={styles.actions}>
      <Pressable onPress={() => setRun(n => n + 1)}><Text style={styles.link}>ပြန်စစ်မယ်</Text></Pressable>
      <Pressable onPress={forget}><Text style={styles.link}>ဒီစက်မှ ဖယ်မယ်</Text></Pressable>
    </View>
  </View>;
}

export default function GuestOrders() {
  const session = useCartStore(s => s.ready && s.owner === null ? s.session : null);
  const [list, setList] = useState(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    guestReceiptIds(session).catch(() => []).then(ids => { if (active) setList({ session, ids }); });
    return () => { active = false; };
  }, [session]));
  if (session === null) return <Redirect href="/(tabs)/cart" />;
  return <SafeAreaView style={{ flex: 1 }}>
    <PageHeader title="အော်ဒါအခြေအနေ" sticky={false} backIcon />
    <FlatList data={list?.session === session ? list.ids : []} keyExtractor={id => id}
      ListEmptyComponent={<Text style={styles.card}>ဒီစက်တွင် သိမ်းထားသော အော်ဒါ မရှိပါ။</Text>}
      renderItem={({ item }) => <Receipt key={session + item} id={item} session={session}
        remove={() => setList(prev => ({ ...prev, ids: prev.ids.filter(id => id !== item) }))} />} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  card: { padding: 16, marginHorizontal: 16, marginTop: 12, gap: 8, backgroundColor: 'white', borderRadius: 12 },
  link: { color: colors.primary, fontWeight: '600', paddingVertical: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
});
