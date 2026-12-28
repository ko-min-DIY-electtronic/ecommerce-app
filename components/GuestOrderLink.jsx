import { useCallback, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCartStore } from '../store/cartStore';
import { guestReceiptIds, pendingGuest } from '../services/order/guest';
import { colors } from '../constants/colors';

export function GuestOrderLink() {
  const session = useCartStore(s => s.ready && s.owner === null ? s.session : null);
  const [link, setLink] = useState(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (session !== null) {
      Promise.all([guestReceiptIds(session), pendingGuest()]).then(([ids, pending]) => {
        if (active) setLink(ids.length || pending ? { session, pending: !!pending } : null);
      }).catch(() => {});
    }
    return () => { active = false; };
  }, [session]));
  if (session === null || link?.session !== session) return null;
  return <Pressable onPress={() => router.push(link.pending ? '/payment_result' : '/guest-orders')}>
    <Text style={{ textAlign: 'center', padding: 12, color: colors.primary, fontWeight: '600' }}>
      {link.pending ? 'မပြီးသေးသော အော်ဒါ ပြန်စစ်မယ်' : 'ဒီစက်မှ အော်ဒါအခြေအနေ'}
    </Text>
  </Pressable>;
}
