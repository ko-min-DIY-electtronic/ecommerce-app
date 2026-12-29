import CourierNotice from '../components/CourierNotice';
import React, { useEffect, useState } from 'react';
import { useCartStore } from '../store/cartStore';
import { guestReceiptIds } from '../services/order/guest';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, Stack } from 'expo-router';
import { useCheckoutStore } from '../store/checkoutStore';
import { SafeAreaView } from 'react-native-safe-area-context';
import colors from '../constants/colors';

export default function OrderSuccess() {
  const { courier, guestId } = useLocalSearchParams();
  const session = useCartStore(s => s.ready && s.owner === null ? s.session : null);
  const [saved, setSaved] = useState(null);
  useEffect(() => {
    let active = true;
    if (guestId && session !== null) guestReceiptIds(session).then(ids => {
      if (active) setSaved({ session, guestId, available: ids.includes(guestId) });
    }).catch(() => {
      if (active) setSaved({ session, guestId, available: false });
    }).catch(() => {});
    return () => { active = false; };
  }, [guestId, session]);
  const router = useRouter();
  // Success is a display route. A stale link must never clear a newer cart.
  const orderResponse = useCheckoutStore(state => state.checkoutData.orderResponse);

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />


      {/* Main Content */}
      <View style={styles.content}>
        {/* Success Icon */}
        <View style={styles.successIconContainer}>
          <View style={styles.successIcon}>
            <Ionicons name="checkmark" size={48} color="#FFFFFF" />
          </View>
        </View>

        {/* Main Title */}
        <Text style={styles.mainTitle}>အော်ဒါ လက်ခံရရှိပါတယ်</Text>

        {courier === '1' && <CourierNotice />}
        <View style={styles.messageContainer}>
          <Text style={styles.messageText}>
            မှာယူထားတဲ့ ပစ္စည်းတွေကို Royal Express Delivery ဖြင့်
          </Text>
          <Text style={styles.messageText}>
            တစ်ပတ်အတွင်းရောက်ရှိအောင်ပို့ဆောင်ပေးပါမယ် ။
          </Text>
          <Text style={styles.messageText}>အခုလို ဝယ်ယူအားပေးတဲ့အတွက်</Text>
          <Text style={styles.messageText}>ကျေးဇူးအများကြီးတင်ရှိပါတယ် ။</Text>
        </View>

        {/* Order Details (if available) */}
        {guestId && saved?.available && saved.session === session && saved.guestId === guestId && (
          <View style={styles.orderDetailsContainer}>
            <Text selectable style={styles.orderDetailsTitle}>#{guestId}</Text>
            <Text style={styles.orderDetailsSubtitle}>အော်ဒါအမှတ်ကို သိမ်းထားပါ။ ဒီစက်မှသာ ပြန်စစ်နိုင်ပါသည်။</Text>
          </View>
        )}
        {!guestId && orderResponse && (
          <View style={styles.orderDetailsContainer}>
            <Text style={styles.orderDetailsTitle}>
              Order ID: {orderResponse.orderId}
            </Text>
            <Text style={styles.orderDetailsSubtitle}>
              Status: {orderResponse.status}
            </Text>
            <Text style={styles.orderDetailsSubtitle}>
              Total: MMK {orderResponse.totalAmount}
            </Text>
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        <Pressable
          style={styles.orderDetailsButton}
          disabled={Boolean(guestId && (saved?.session !== session || saved?.guestId !== guestId))}
          onPress={() => {
            // Navigate to order details page
            if (!guestId) return router.push('/order-history');
            if (saved?.available && saved.session === session && saved.guestId === guestId) {
              router.replace({ pathname: '/guest-order-detail/[id]', params: { id: guestId, from: 'success' } });
            } else {
              router.replace('/guest-orders?from=success');
            }
          }}
        >
          <Text style={styles.orderDetailsButtonText}>အော်ဒါအသေးစိတ်</Text>
        </Pressable>

        <Pressable
          style={styles.continueShoppingButton}
          onPress={() => {
            // Navigate to home/products page
            router.push('/(tabs)');
          }}
        >
          <Text style={styles.continueShoppingButtonText}>
            အခြား ပစ္စည်းတွေကြည့်မယ်
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  headerTitle: {
    fontSize: 14,
    color: '#333333',
    textAlign: 'center',
    fontWeight: '500',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  successIconContainer: {
    marginBottom: 32,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  mainTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333333',
    textAlign: 'center',
    marginBottom: 24,
  },
  messageContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  messageText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 8,
    fontFamily: 'NotoSansMyanmar-Regular',
    // textShadowColor: colors.text.primary,
    // textShadowOffset: { width: 0.2, height: 0.1 },
    // textShadowRadius: 0.5,

  },
  orderDetailsContainer: {
    backgroundColor: '#F8F8F8',
    borderRadius: 12,
    padding: 16,
    marginBottom: 32,
    alignItems: 'center',
  },
  orderDetailsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333333',
    marginBottom: 4,
  },
  orderDetailsSubtitle: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 2,
  },
  buttonContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 12,
  },
  orderDetailsButton: {
    // flex: 1,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: 50,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  orderDetailsButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#333333',
  },
  continueShoppingButton: {
    flex: 1,
    backgroundColor: colors.button.primary,
    borderRadius: 50,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueShoppingButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#FFFFFF',
  },
});
