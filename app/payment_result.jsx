import { recoverGuest, forgetMissing } from '../services/order/guest';
import React, { useCallback, useRef, useState } from 'react';
import {
  Alert, AppState, View, Text, StyleSheet, Pressable, BackHandler, ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import colors from '../constants/colors';
import { useCartStore } from '../store/cartStore';
import { finishOrder, useCheckoutStore } from '../store/checkoutStore';
import { getOrderDetail } from '../services/order/getOrderDetail';
import { submission } from '../services/order/checkoutFlow';
import { getOrderAttempt } from '../services/order/createOrder';
import { validAttemptResponse } from '../utils/checkoutSubmission.mjs';
import { pollPayment } from '../utils/paymentStatus.mjs';

const labels = {
  pending: 'အော်ဒါ အတည်ပြုချက် စောင့်နေဆဲဖြစ်သည်',
  unknown: 'အော်ဒါ အခြေအနေ အတည်မပြုနိုင်သေးပါ',
  cancelled: 'အော်ဒါ ပယ်ဖျက်ပြီးပါပြီ',
  failed: 'ငွေချေမှု မအောင်မြင်ပါ',
  missing: 'စစ်ဆေးရန် အော်ဒါ မတွေ့ပါ',
};

export default function PaymentResult() {
  const router = useRouter();
  const session = useRef(useCartStore.getState().session).current;
  const owner = useRef(useCartStore.getState().owner).current;
  const draftState = useCheckoutStore(state => state.checkoutData);
  const [guest, setGuest] = useState(null);
  const registeredAttempt = owner ? draftState.attempt : null;
  const registeredId = owner ? draftState.orderResponse?.orderId : undefined;
  const attempt = owner ? registeredAttempt : guest;
  const orderResponse = owner ? draftState.orderResponse : guest?.orderId
    ? { orderId: guest.orderId, totalAmount: guest.expectedTotal } : null;
  const orderId = orderResponse?.orderId;
  const [status, setStatus] = useState('pending');
  const [checking, setChecking] = useState(false);
  const [retry, setRetry] = useState(0);
  const home = useCallback(() => router.replace('/(tabs)'), [router]);

  // The redirect carries no proof of payment. Only check this account's saved order.
  useFocusEffect(useCallback(() => {
    if (!owner) {
      let generation = 0, timer;
      const resumeGuest = state => {
        clearTimeout(timer);
        const run = ++generation;
        if (state !== 'active') return;
        const valid = () => generation === run && useCartStore.getState().session === session;
        const check = async count => {
          if (!valid()) return;
          setChecking(true);
          const result = await recoverGuest(session).catch(() => ({ kind: 'unknown' }));
          if (!valid()) return;
          if (result.kind === 'accepted') {
            router.replace({ pathname: '/order-success', params: { guestId: result.attempt.orderId, courier: '1' } });
            return;
          }
          setGuest(result.attempt || null);
          setStatus(result.kind === 'stale' ? 'unknown' : result.kind);
          if (count < 3 && ['pending', 'unknown'].includes(result.kind)) {
            timer = setTimeout(() => check(count + 1), 1500 * (count + 1));
          } else setChecking(false);
        };
        void check(0);
      };
      resumeGuest(AppState.currentState ?? 'active');
      const listener = AppState.addEventListener('change', resumeGuest);
      return () => { generation++; clearTimeout(timer); listener.remove(); };
    }
    const attempt = registeredAttempt;
    const orderId = registeredId;
    let stop;
    const current = () => {
      const draft = useCheckoutStore.getState().checkoutData;
      return owner && session === useCartStore.getState().session &&
        owner === useCartStore.getState().owner && draft.attempt === attempt &&
        draft.orderResponse?.orderId === orderId;
    };
    const resume = state => {
      stop?.();
      stop = undefined;
      if (state !== 'active' || !current()) return;
      if (!orderId) {
        if (!attempt?.attemptId || submission.isBusy()) return;
        let stopped = false;
        stop = () => { stopped = true; };
        setChecking(true);
        getOrderAttempt(attempt.attemptId).then(response => {
          if (stopped || !current() || !validAttemptResponse(response, attempt)) return;
          const { orderId, status, finalAmount } = response.data;
          const checkout = useCheckoutStore.getState();
          return checkout.setOrderResponse({ orderId, status, totalAmount: finalAmount },
            checkout.checkoutData.orderRevision);
        }).catch(() => {
          if (!stopped && current()) setStatus('unknown');
        }).finally(() => {
          if (!stopped && current()) setChecking(false);
        });
        return;
      }
      setChecking(true);
      stop = pollPayment({
        reference: { owner, session, orderId, method: attempt?.method },
        current,
        fetch: getOrderDetail,
        report: (value, again) => {
          if (value === 'confirmed' && finishOrder(orderId, session)) {
            router.replace(attempt?.attemptId ? '/order-success?courier=1' : '/order-success');
            return;
          }
          setStatus(value === 'confirmed' ? 'unknown' : value);
          setChecking(again);
          if (value === 'cancelled') useCheckoutStore.getState().discardAttempt();
        },
      });
    };
    resume(AppState.currentState ?? 'active');
    const app = AppState.addEventListener('change', resume);
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      home();
      return true;
    });
    return () => {
      stop?.();
      app.remove();
      back.remove();
    };
  }, [owner, session, registeredId, registeredAttempt, retry, router, home]));

  const unknownAttempt = !orderId && Boolean(attempt);
  const confirmMissing = () => {
    Alert.alert('ဆိုင်နဲ့ စစ်ဆေးပြီးပြီလား။',
      'အော်ဒါ မဝင်ကြောင်း ဆိုင်မှ အတည်ပြုပြီးမှသာ ဆက်လုပ်ပါ။ ထပ်တင်ပါက အော်ဒါနှစ်ခါ ဝင်နိုင်ပါသည်။',
      [
        { text: 'မလုပ်တော့ပါ', style: 'cancel' },
        { text: 'အော်ဒါ မဝင်ကြောင်း စစ်ပြီးပါပြီ', onPress: () => {
          if (!owner) {
            forgetMissing(session).then(ok => { if (ok) router.replace('/(tabs)/cart'); }).catch(() => setStatus('unknown'));
            return;
          }
          const draft = useCheckoutStore.getState().checkoutData;
          if (submission.isBusy() || !owner || session !== useCartStore.getState().session ||
              draft.attempt !== attempt || draft.orderResponse) return;
          useCheckoutStore.getState().discardAttempt();
          router.replace('/(tabs)/cart');
        } },
      ]);
  };

  const display = orderId || status === 'cancelled' ? status : unknownAttempt ? 'unknown' : 'missing';
  const failed = display === 'failed' || display === 'cancelled';
  const color = failed ? colors.error.main : colors.warning.main;
  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <View style={styles.content}>
        <View style={[styles.iconContainer, { backgroundColor: failed ? colors.error.light : colors.warning.light }]}>
          {checking ? (
            <ActivityIndicator size="large" color={color} />
          ) : (
            <Ionicons name={failed ? 'close-circle' : 'time'} size={80} color={color} />
          )}
        </View>
        <Text style={[styles.title, { color }]}>{labels[display]}</Text>
        <Text style={styles.subtitle}>
          {unknownAttempt
            ? 'အော်ဒါဝင်မဝင် အတည်မပြုနိုင်သေးပါ။ ထပ်မတင်မီ ဆိုင်နဲ့ စစ်ဆေးပေးပါ။'
            : orderId
              ? checking ? 'အော်ဒါကို ပြန်စစ်နေပါသည်။' : 'ထပ်မတင်ဘဲ အခြေအနေ ပြန်စစ်ပါ။ လိုအပ်ပါက ဆိုင်ကို ဆက်သွယ်ပါ။'
              : ''}
        </Text>
        {orderId && (
          <View style={styles.detailsCard}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Order ID</Text>
              <Text selectable style={styles.detailValue}>{orderId}</Text>
            </View>
            {Number.isFinite(orderResponse.totalAmount) && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>ပမာဏ</Text>
                <Text style={styles.detailValue}>{orderResponse.totalAmount.toLocaleString()} MMK</Text>
              </View>
            )}
          </View>
        )}
      </View>
      <View style={styles.footer}>
        <Pressable style={styles.primaryButton} onPress={home}>
          <Text style={styles.primaryButtonText}>ပင်မစာမျက်နှာသို့ သွားမည်</Text>
        </Pressable>
        {(orderId || attempt?.attemptId) && !checking && (
          <Pressable style={styles.secondaryButton} onPress={() => setRetry(value => value + 1)}>
            <Text style={styles.secondaryButtonText}>အခြေအနေပြန်စစ်မယ်</Text>
          </Pressable>
        )}
        {unknownAttempt && !checking && (
          <Pressable style={styles.secondaryButton} onPress={confirmMissing}>
            <Text style={styles.secondaryButtonText}>ဆိုင်နဲ့ စစ်ဆေးပြီးပါပြီ</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
    fontFamily: 'NotoSansMyanmar-Regular',
  },
  subtitle: {
    fontSize: 16,
    color: '#666666',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
    fontFamily: 'NotoSansMyanmar-Regular',
  },
  detailsCard: {
    width: '100%',
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  detailLabel: {
    fontSize: 14,
    color: '#888888',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333333',
  },
  footer: {
    padding: 24,
    gap: 12,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'NotoSansMyanmar-Regular',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  secondaryButtonText: {
    color: '#666666',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'NotoSansMyanmar-Regular',
  },
});
