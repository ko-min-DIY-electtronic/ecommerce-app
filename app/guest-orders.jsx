import { useCallback } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import HistoryList from '../components/orders/HistoryList';
import { useGuestQuery, useGuestSession } from '../hooks/useGuestOrders';
import { guestHistory } from '../services/order/guest';

const showDetail = id => router.push(`/guest-order-detail/${id}`);

export default function GuestOrders() {
  const session = useGuestSession();
  if (session === null) return <Redirect href="/(tabs)/cart" />;
  return <GuestHistory key={session} session={session} />;
}

function GuestHistory({ session }) {
  const { from } = useLocalSearchParams();
  const back = useCallback(() => {
    if (from === 'success' || !router.canGoBack()) router.dismissTo('/(tabs)/cart');
    else router.back();
  }, [from]);
  const load = useCallback((signal, progress) => guestHistory(session, signal, progress), [session]);
  const query = useGuestQuery(load, back);
  return <HistoryList query={query} onDetail={showDetail} onBackPress={back} />;
}
