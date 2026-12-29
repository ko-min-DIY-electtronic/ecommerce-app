import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import OrderDetailView, { Action } from '../../components/orders/OrderDetailView';
import { useGuestQuery, useGuestSession } from '../../hooks/useGuestOrders';
import { forgetReceipt, guestDetail, guestReceiptIds, pendingGuest } from '../../services/order/guest';
import { guestPayment } from '../../utils/guestCheckout.mjs';

export default function GuestOrderDetail() {
  const { id, from } = useLocalSearchParams();
  const session = useGuestSession();
  if (session === null) return <Redirect href="/(tabs)/cart" />;
  if (typeof id !== 'string' || !/^[a-f\d]{24}$/.test(id)) return <Redirect href="/guest-orders" />;
  return <Detail key={session + ':' + id} id={id} session={session} direct={from === 'success'} />;
}

function Detail({ id, session, direct }) {
  const focused = useIsFocused();
  const [access, setAccess] = useState(null);
  const back = useCallback(() => {
    if (direct || !router.canGoBack()) router.replace('/guest-orders?from=success');
    else router.back();
  }, [direct]);
  const load = useCallback(async signal => {
    const [ids, pending] = await Promise.all([guestReceiptIds(session), pendingGuest()]);
    if (signal.aborted) return null;
    const saved = ids.includes(id);
    setAccess(saved ? pending?.orderId === id ? 'pending' : 'saved' : null);
    return saved ? guestDetail(id, session, signal) : null;
  }, [id, session]);
  const query = useGuestQuery(load, back);
  const payment = query.data && guestPayment(query.data);
  const forget = () => Alert.alert('ဒီစက်မှ ဖယ်မယ်', 'နောက်တစ်ကြိမ် ပြန်စစ်၍မရပါ။ ဆိုင်ရှိ အော်ဒါကို မဖျက်ပါ။', [
    { text: 'မဖယ်ပါ', style: 'cancel' },
    { text: 'ဖယ်မယ်', onPress: async () => {
      const removed = await forgetReceipt(id, session).catch(() => false);
      if (removed) back();
      else Alert.alert('ထပ်စမ်းပါ');
    } },
  ]);
  const footer = access === 'pending'
    ? <Action onPress={() => router.push('/payment_result')}>မပြီးသေးသော အော်ဒါ ပြန်စစ်မယ်</Action>
    : access === 'saved' ? <Action onPress={forget}>ဒီစက်မှ ဖယ်မယ်</Action> : null;
  if (!focused) return null;
  return (
    <OrderDetailView id={id} valid query={query} payment={payment} onBackPress={back} footer={footer}
      errorMessage={query.unavailable ? '#' + id + '\nအော်ဒါအမှတ်ဖြင့် ဆိုင်သို့ ဆက်သွယ်စစ်ဆေးပါ။' : undefined} />
  );
}
