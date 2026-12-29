import { openStoreDialer, storeNumber } from '../utils/storeDialer';
import CourierNotice from '../components/CourierNotice';
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useCartStore } from '../store/cartStore';
import { useCheckoutStore } from '../store/checkoutStore';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import PageHeader from './components/PageHeader';
import { colors } from '../constants/colors';
import { useAuthStore } from '../store/authStore';
import { loadMethods } from '../services/order/checkoutFlow';

const guestIssues = {
  ALL_DISABLED: 'ဆိုင်က ငွေချေနည်းအားလုံးကို ခေတ္တပိတ်ထားပါတယ်။',
  KPAY_UNAVAILABLE: 'KBZPay ကို လောလောဆယ် အသုံးပြုလို့ မရသေးပါ။',
  NETWORK: 'ဆာဗာနဲ့ ချိတ်ဆက်လို့ မရသေးပါ။ အင်တာနက်လိုင်းကို စစ်ပြီး ပြန်စမ်းပေးပါ။',
  GUEST_EXPIRED: 'ဧည့်သည်အဖြစ် အသုံးပြုချိန် ကုန်ဆုံးသွားပါပြီ။ ပြန်စစ်ပေးပါ။',
  CHECKOUT_PAUSED: 'လက်ရှိ အော်ဒါလက်ခံခြင်း ခေတ္တရပ်ထားပါတယ်။',
};

export default function CheckoutStep3() {
  const router = useRouter();
  const owner = useAuthStore(state => state.user?._id ?? null);
  const [methods, setMethods] = useState([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isLoadingCOD, setIsLoadingCOD] = useState(true);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(null);
  const moving = useRef(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    const session = useCartStore.getState().session;
    const current = () => active && useCartStore.getState().session === session;
    moving.current = false;
    setIsNavigating(false);
    setIsLoadingCOD(true);
    setMethods([]);
    setError(null);
    setSelectedPaymentMethod(null);
    if (!useCartStore.getState().ready || useCartStore.getState().owner !== owner) {
      setError('SESSION');
      setIsLoadingCOD(false);
      return;
    }
    loadMethods(owner).then(({ methods: allowed, reason }) => {
      if (!current()) return;
      const previous = useCheckoutStore.getState().checkoutData.paymentInfo?.selectedMethod;
      setMethods(allowed);
      if (!allowed.length) setError(reason ?? null);
      setSelectedPaymentMethod(allowed.includes(previous) ? previous : allowed[0] ?? null);
    }).catch(failure => {
      if (!current()) return;
      const network = failure?.isAxiosError && !failure.response;
      setError(network ? 'NETWORK' : failure?.response?.data?.code ?? 'SETTINGS_UNAVAILABLE');
    }).finally(() => {
      if (current()) setIsLoadingCOD(false);
    });
    return () => { active = false; };
  }, [owner, retry]));

  const codEnabled = methods.includes('cash-on-delivery');
  const kpayEnabled = methods.includes('k-pay');
  const draft = useCheckoutStore(state => state.checkoutData);
  const selectedPaymentType = selectedPaymentMethod === 'k-pay' ? 'kpay' : 'cash';
  const disabled = isNavigating || isLoadingCOD || !methods.includes(selectedPaymentMethod);
  const paymentMethods = [
    ...(codEnabled
      ? [{ key: 'cash-on-delivery', label: 'အိမ်အရောက်ငွေချေ', type: 'radio' }]
      : []),
    ...(kpayEnabled
      ? [{ key: 'k-pay', label: 'ငွေကြိုရှင်း', type: 'radio' }]
      : []),
  ];

  // Payment type options based on selected payment method
  const getPaymentTypeOptions = () => {
    if (selectedPaymentMethod === 'cash-on-delivery') {
      return [{ key: 'cash', label: 'ငွေသား', icon: 'cash-outline' }];
    } else if (selectedPaymentMethod === 'k-pay') {
      return [{ key: 'kpay', label: 'KBZPay', icon: 'card-outline' }];
    }
    return [];
  };

  const proceed = () => {
    if (moving.current || disabled || useCartStore.getState().owner !== owner) return;
    moving.current = true;
    setIsNavigating(true);
    const checkout = useCheckoutStore.getState();
    checkout.setPaymentMethod(selectedPaymentMethod);
    checkout.setPaymentDetails({ paymentType: selectedPaymentType });
    router.push('/checkout-step4');
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <PageHeader
        title="စစ်ဆေးပါ"
        showBackButton={true}
        rightContent="စုစုပေါင်း အဆင့် ၄ ဆင့်"
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Payment Information Section */}
        <View style={styles.paymentInfoSection}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Text style={styles.sectionTitle}>ငွေပေးချေမှုဆိုင်ရာ</Text>
              <Text style={styles.sectionTitle}>အချက်အလက်များ</Text>
            </View>
            <View style={styles.currentStepBadge}>
              <Text style={styles.currentStepText}>အဆင့် နံပါတ် ၃</Text>
            </View>
          </View>

          {/* Payment Method Section */}
          <View style={styles.paymentMethodSection}>
            <Text style={styles.subsectionTitle}>ငွေပေးချေမှု</Text>
            <View style={styles.paymentOptionsCard}>
              {isLoadingCOD ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.loadingText}>စစ်ဆေးနေသည်...</Text>
                </View>
              ) : !methods.length && owner === null ? (
                <View style={styles.paymentIssue}>
                  <Text accessibilityLiveRegion="polite" style={styles.issueText}>
                    {guestIssues[error] ?? 'ငွေချေနည်းတွေကို လောလောဆယ် စစ်ဆေးလို့ မရသေးပါ။ ခဏနေရင် ပြန်စစ်ပေးပါ။'}
                  </Text>
                  <Pressable accessibilityRole="button" style={styles.retryButton}
                    onPress={() => { setIsLoadingCOD(true); setRetry(value => value + 1); }}>
                    <Text style={styles.retryLabel}>ပြန်စစ်မယ်</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" style={styles.callButton} onPress={openStoreDialer}>
                    <Ionicons name="call-outline" size={18} color={colors.primary} />
                    <Text style={styles.callLabel}>ဆိုင်ကို ဖုန်းခေါ်မယ်{'\n'}{storeNumber}</Text>
                  </Pressable>
                </View>
              ) : !methods.length ? (
                <Pressable onPress={() => setRetry(value => value + 1)}>
                  <Text>{error ? 'ငွေချေနည်းများ စစ်ဆေးမရပါ။' : 'အသုံးပြုနိုင်သော ငွေချေနည်းမရှိပါ။'}</Text>
                  <Text>ပြန်စစ်မယ်</Text>
                </Pressable>
              ) : (
                paymentMethods.map((method) => {
                  return (
                    <Pressable
                      key={method.key}
                      style={styles.paymentOption}
                      onPress={() => setSelectedPaymentMethod(method.key)}
                    >
                      <View style={styles.paymentOptionLeft}>
                        {method.type === 'checkbox' ? (
                          <View
                            style={[
                              styles.checkbox,
                              selectedPaymentMethod === method.key &&
                                styles.checkboxSelected,
                            ]}
                          >
                            {selectedPaymentMethod === method.key && (
                              <Ionicons
                                name="checkmark"
                                size={16}
                                color="#FFFFFF"
                              />
                            )}
                          </View>
                        ) : (
                          <View
                            style={[
                              styles.radioButton,
                              selectedPaymentMethod === method.key &&
                                styles.radioButtonSelected,
                            ]}
                          >
                            {selectedPaymentMethod === method.key && (
                              <View style={styles.radioButtonInner} />
                            )}
                          </View>
                        )}
                        <Text style={styles.paymentOptionText}>
                          {method.label}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </View>

          {/* Payment Type Section - Only show if payment method is selected and at least one payment method is enabled */}
          {selectedPaymentMethod && (codEnabled || kpayEnabled) && (
            <View style={styles.paymentTypeSection}>
              <Text style={styles.subsectionTitle}>ငွေပေးချေမှု နည်းလမ်း</Text>
              <View style={styles.paymentOptionsCard}>
                {getPaymentTypeOptions().map((option) => (
                  <Pressable
                    key={option.key}
                    style={styles.paymentTypeOption}
                    disabled
                  >
                    <View style={styles.paymentTypeOptionLeft}>
                      {option.key === 'kpay' ? (
                        <View style={styles.kpayIconContainer}>
                          <Image
                            source={require('../assets/images/kpay.png')}
                            style={styles.kpayIcon}
                            resizeMode="contain"
                          />
                        </View>
                      ) : (
                        <MaterialCommunityIcons
                          name="currency-usd"
                          size={20}
                          color="black"
                        />
                      )}
                      <Text style={styles.paymentOptionText}>
                        {option.label}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.radioButton,
                        selectedPaymentType === option.key &&
                          styles.radioButtonSelected,
                      ]}
                    >
                      {selectedPaymentType === option.key && (
                        <View style={styles.radioButtonInner} />
                      )}
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
        {draft.addressInfo?.policyVersion === 2 && (
          <>
            {selectedPaymentMethod && (
              <Text style={{ padding: 12, fontWeight: '600' }}>
                {selectedPaymentMethod === 'k-pay' ? 'ယခုပေးရမည့် ပစ္စည်းဖိုး' : 'ပစ္စည်းရောက်မှ ပေးရမည့် ပစ္စည်းဖိုး'}
                {' MMK '}{draft.orderSummary?.grandTotal?.toLocaleString()}
              </Text>
            )}
            <CourierNotice />
          </>
        )}
      </ScrollView>

      {/* Bottom Action Buttons */}
      <View style={styles.bottomActions}>
        <TouchableOpacity
          style={[styles.backActionButton, isNavigating && { opacity: 0.7 }]}
          disabled={isNavigating}
          onPress={() => {
            if (isNavigating) return;
            setIsNavigating(true);
            router.back();
            setTimeout(() => setIsNavigating(false), 1000);
          }}
        >
          <Text style={styles.backActionText}>ပြန်သွားမယ်</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.payActionButton,
            disabled && { opacity: 0.7 },
          ]}
          disabled={disabled}
          onPress={proceed}
        >
          {isNavigating ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Text style={styles.payActionText}>ငွေပေးချေမယ်</Text>
          )}
        </TouchableOpacity>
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
    paddingHorizontal: 20,
  },
  paymentInfoSection: {
    marginTop: 24,
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
    paddingBottom: 16,
  },
  sectionTitleContainer: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'NotoSansMyanmar-Regular',
    lineHeight: 38,
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  currentStepBadge: {
    backgroundColor: colors.background.secondary,
    paddingHorizontal: 18,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 24,
  },
  currentStepText: {
    color: colors.text.primary,
    fontSize: 12,
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  paymentMethodSection: {
    marginBottom: 24,
  },
  paymentTypeSection: {
    marginBottom: 24,
  },
  subsectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 12,
  },
  paymentIssue: { alignItems: 'center', gap: 12 },
  issueText: { fontFamily: 'NotoSansMyanmar-Regular', color: colors.text.secondary, textAlign: 'center' },
  retryButton: { paddingHorizontal: 26, paddingVertical: 10, borderRadius: 24, backgroundColor: colors.primary },
  retryLabel: { fontFamily: 'NotoSansMyanmar-Regular', color: colors.white },
  callButton: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  callLabel: { fontFamily: 'NotoSansMyanmar-Regular', color: colors.primary, textAlign: 'center', flexShrink: 1 },
  paymentOptionsCard: {
    backgroundColor: colors.background.secondary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    padding: 16,
  },
  paymentOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  paymentTypeOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  paymentTypeOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  paymentTypeIcon: {
    marginRight: 12,
  },
  kpayIconContainer: {
    marginRight: 12,
  },
  kpayIcon: {
    width: 32,
    height: 32,
  },
  paymentOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: colors.border.light,
    borderRadius: 4,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: colors.primary,
    opacity: 0.2,
    borderRadius: 10,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioButtonSelected: {
    borderColor: colors.primary,
    opacity: 1,
  },
  radioButtonInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  paymentOptionText: {
    fontSize: 14,
    color: colors.text.primary,
  },

  bottomActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
  },
  backActionButton: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  backActionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000000',
  },
  payActionButton: {
    flex: 1,
    backgroundColor: '#333333',
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: 'center',
  },
  payActionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)', // 50% opacity overlay
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '100%',
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  paymentProcessingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E5E5E5',
    alignItems: 'center',
    width: '100%',
  },
  paymentProcessingTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: 12,
  },
  paymentProcessingDescription: {
    fontSize: 14,
    color: '#000000',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  loadingDots: {
    marginVertical: 16,
  },
  waitingText: {
    fontSize: 14,
    color: '#666666',
    marginTop: 8,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    fontSize: 14,
    color: colors.text.secondary,
    marginLeft: 8,
    fontFamily: 'NotoSansMyanmar-Regular',
  },
});
