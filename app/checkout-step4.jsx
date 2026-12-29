import { checkoutRedirectUrl } from '../utils/storefrontPayment';
import CourierNotice from '../components/CourierNotice';
import { useCartStore } from '../store/cartStore';
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  Image,
  Alert, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useCheckoutStore } from '../store/checkoutStore';
import { useAuthStore } from '../store/authStore';
import { useAddressesChanged } from '../hooks/useAddresses';
import StockReview from '../components/StockReview';
import { useStockReview } from '../hooks/useStockReview';
import { submission } from '../services/order/checkoutFlow';
import colors from '../constants/colors';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import CheckoutItemRow, { checkoutItemKey } from '../components/CheckoutItemRow';
import PageHeader from './components/PageHeader';
import * as WebBrowser from 'expo-web-browser';
import OrderLoadingModal from './components/OrderLoadingModal';
import Toast from 'react-native-toast-message';
import DeliveryZoneErrorModal from './components/DeliveryZoneErrorModal';

const renderRow = ({ item }) => <CheckoutItemRow item={item} styles={styles} />;

export default function CheckoutStep4() {
  const router = useRouter();
  const invalidateAddress = useAddressesChanged();
  const checkoutData = useCheckoutStore(state => state.checkoutData);
  const user = useAuthStore(state => state.user);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [modalMessage, setModalMessage] = useState('');

  const { contactInfo, addressInfo, orderItems, orderSummary, paymentInfo } =
    checkoutData;

  // Get selected payment method from checkout store or default to prepayment
  const selectedPaymentMethod = paymentInfo?.selectedMethod;

  const review = useStockReview(true);
  const active = useRef(false);
  useFocusEffect(useCallback(() => {
    active.current = true;
    setIsCreatingOrder(false);
    return () => { active.current = false; };
  }, []));

  const handleCreateOrder = async () => {
    if (submission.isBusy() || isCreatingOrder) return;
    const { session } = useCartStore.getState();
    const current = () => active.current && useCartStore.getState().session === session;
    const result = await review.run({
      submit: options => submission.submit(checkoutData, user?._id ?? null, current, options),
      onValidated: () => setIsCreatingOrder(true),
    });
    if (!current()) return;
    setIsCreatingOrder(false);
    if (!result || result.kind === 'busy') return;
    if (result.kind === 'guestSuccess') {
      router.replace({ pathname: '/order-success', params: { courier: '1', guestId: result.orderId } });
      return;
    }
    if (result.kind === 'guestPending') {
      router.replace('/payment_result');
      if (result.redirect?.result === 'SUCCESS') {
        const link = checkoutRedirectUrl(result.redirect);
        if (link && session === useCartStore.getState().session) {
          try { await WebBrowser.openBrowserAsync(link); }
          catch { Alert.alert('KBZPay', 'ငွေချေမှု အခြေအနေ ပြန်စစ်ပါ။'); }
        }
      }
      return;
    }
    if (result.kind === 'pending' || result.kind === 'unknown') {
      const orderId = useCheckoutStore.getState().checkoutData.orderResponse?.orderId;
      router.replace('/payment_result');
      const data = result.redirect;
      if (data?.result === 'SUCCESS' && orderId) {
        const redirectUrl = checkoutRedirectUrl(data);
        if (!redirectUrl) {
          Alert.alert('KBZPay', 'ငွေချေမှုလင့်ခ် အတည်မပြုနိုင်ပါ။ အော်ဒါအသစ်မတင်ဘဲ အခြေအနေ ပြန်စစ်ပါ။');
          return;
        }
        setTimeout(async () => {
          if (session !== useCartStore.getState().session ||
              orderId !== useCheckoutStore.getState().checkoutData.orderResponse?.orderId) return;
          try {
            await WebBrowser.openBrowserAsync(redirectUrl);
          } catch {
            Alert.alert('KBZPay', 'ငွေချေမှု စာမျက်နှာ မဖွင့်နိုင်ပါ။ အော်ဒါအခြေအနေ ပြန်စစ်ပါ။');
          }
        }, 1000);
      }
    } else if (result.kind === 'update') {
      useCheckoutStore.getState().resetDelivery();
      Alert.alert('App ကို Update လုပ်ပါ', 'အော်ဒါအသစ်တင်ရန် App ကို Update လုပ်ပေးပါ။ Cart ထဲက ပစ္စည်းတွေကို သိမ်းထားပါတယ်။', [
        { text: 'နောက်မှ', style: 'cancel' },
        { text: 'Play Store သို့ သွားရန်', onPress: () => Linking.openURL(
          'https://play.google.com/store/apps/details?id=com.diykomin.store'
        ).catch(() => Alert.alert('Play Store ကို ဖွင့်မရပါ။')) },
      ]);
      router.replace('/(tabs)/cart');
    } else if (result.kind === 'review' || result.kind === 'rejected') {
      setModalMessage('အော်ဒါ မတင်ရသေးပါ။ ပစ္စည်း၊ လိပ်စာနဲ့ ပေးချေရမယ့်ငွေကို ပြန်စစ်ပါ။');
      setShowErrorModal(true);
    } else if (result.kind === 'zone') {
      Alert.alert('ပို့ဆောင်ရန် လိပ်စာ', 'ဤမြို့နယ်ကို ပို့ဆောင်၍ မရတော့ပါ။ လိပ်စာ ပြန်ရွေးပေးပါ။');
      router.replace('/checkout-step1');
    } else if (result.kind === 'method') {
      Alert.alert('အသိပေးချက်', 'ငွေချေနည်း ပြန်ရွေးပါ။');
      router.replace('/checkout-step3');
    } else if (result.kind === 'storage' || result.kind === 'retry') {
      Toast.show({
        type: 'error',
        text1: 'အော်ဒါ မပို့ရသေးပါ။',
        text2: result.kind === 'storage'
          ? 'မှတ်တမ်း မသိမ်းနိုင်ပါ။ စက်ထဲတွင် နေရာလွတ်ရှိမရှိ စစ်ဆေးပြီး App ပြန်ဖွင့်ပါ။'
          : 'အချက်အလက် စစ်ဆေးမရပါ။ ပြန်လည်ကြိုးစားပါ။',
      });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <PageHeader
        title="စစ်ဆေးပါ"
        showBackButton={true}
        rightContent="စုစုပေါင်း အဆင့် ၄ ဆင့်"
      />

      <FlatList
        style={styles.content}
        showsVerticalScrollIndicator={false}
        data={orderItems}
        renderItem={renderRow}
        keyExtractor={checkoutItemKey}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        ListHeaderComponent={
          <>

            <View style={styles.purchasedItemsSection}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleContainer}>
                  <Text style={styles.sectionTitle}>အော်ဒါ အကျဉ်းချုပ်</Text>
                </View>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>အဆင့် နံပါတ် ၄</Text>
                </View>
              </View>
            </View>

            {/* Contact & Address Summary */}
            {(contactInfo || addressInfo) && (
              <View style={styles.contactAddressSection}>

                {contactInfo && (
                  <View>
                    <Text style={styles.subsectionTitle}>
                      ဝယ်ယူသူ အချက်အလက်များ
                    </Text>
                    <View style={styles.contactCards}>
                      <View style={styles.contactCard}>
                        <View style={styles.contactCardHeader}>
                          <MaterialCommunityIcons name="account-circle-outline" size={17} color="black" />
                          <Text style={styles.contactLabel}>နာမည်</Text>
                        </View>
                        <Text style={styles.contactValue}>
                          {user?.userName || contactInfo.name || 'Guest User'}
                        </Text>
                      </View>
                      <View style={styles.contactCard}>
                        <View style={styles.contactCardHeader}>
                          <Ionicons name="call-outline" size={24} color="#666666" />
                          <Text style={styles.contactLabel}>ဖုန်းနံပါတ်</Text>
                        </View>
                        <Text style={styles.contactValue}>
                          {contactInfo.phoneNumber || 'Not provided'}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}

                {addressInfo && (
                  <View style={styles.exactAddressCard}>
                    <View style={styles.contactCardHeader}>
                      <Ionicons name="location-outline" size={17} color="black" />
                      <Text style={styles.contactLabel}>
                        ပို့ဆောင်ရန် လိပ်စာ အတိအကျ
                      </Text>
                    </View>

                    <Text style={styles.contactValue}>
                      {addressInfo.fullAddress || 'No address provided'}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Purchased Items Section */}
            <View style={styles.purchasedItemsSection}>
              <Text style={styles.sectionTitle}>ဝယ်ယူထားသော ပစ္စည်းများ</Text>
            </View>
          </>
        }
        ListFooterComponent={
          <View style={styles.listFooter}>
            {/* Order Summary Section */}
            <View style={styles.orderSummarySection}>
              <Text style={styles.sectionTitle}>အော်ဒါ အကျဉ်းချုပ်</Text>

              <View style={styles.summaryContainer}>
                {addressInfo?.policyVersion === 2 ? <CourierNotice summary /> : (<>
                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>စုစုပေါင်း</Text>
                    <Text style={styles.summaryValue}>
                      MMK {orderSummary?.subtotal?.toLocaleString()}
                    </Text>
                  </View>

                  <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>ပို့ဆောင်ခ</Text>
                    <Text style={styles.summaryValue}>
                      MMK {orderSummary?.shippingFee?.toLocaleString()}
                    </Text>
                  </View>

                  {orderSummary?.totalWeight > 2 && (
                    <View style={styles.summaryRow}>
                      <View style={styles.overweightRow}>
                        <Text style={styles.summaryLabel}>ဝန်ပိုကြေး</Text>
                        <Text style={styles.weightText}>
                          {orderSummary?.totalWeight?.toFixed(2)} KG
                        </Text>
                      </View>
                      <Text style={styles.summaryValue}>
                        MMK {orderSummary?.overweightCharge?.toLocaleString()}
                      </Text>
                    </View>
                  )}
                </>)}
                <View style={[styles.summaryRow, styles.grandTotalRow]}>
                  <Text style={styles.grandTotalLabel}>{addressInfo?.policyVersion === 2 ? 'ပစ္စည်းဖိုး စုစုပေါင်း' : 'စုစုပေါင်း'}</Text>
                  <Text style={styles.grandTotalValue}>
                    MMK {orderSummary?.grandTotal?.toLocaleString()}
                  </Text>
                </View>
              </View>
            </View>

            {/* Payment Method Section */}
            <View style={styles.paymentSection}>
              <View style={styles.paymentHeader}>
                <Text style={styles.sectionTitle}>ငွေပေးချေမှု</Text>
                <Pressable
                  style={styles.changeButton}
                  onPress={() => router.push('/checkout-step3')}
                >
                  <Text style={styles.changeButtonText}>ပြောင်းလဲရန်</Text>
                </Pressable>
              </View>

              <View style={styles.paymentMethodDisplay}>
                {/* Payment Method Card */}
                <View style={styles.paymentMethodCard}>
                  <View style={styles.paymentCardLeft}>
                    <View>
                      <MaterialCommunityIcons name="currency-usd" size={20} color={colors.text.primary} />
                    </View>
                    <Text style={styles.paymentMethodLabel}>ငွေပေးချေမှု</Text>
                  </View>
                  <Text style={styles.paymentMethodValue}>
                    {selectedPaymentMethod === 'cash-on-delivery'
                      ? 'အိမ်အရောက်ငွေချေ'
                      : 'ငွေကြိုရှင်း'}
                  </Text>
                </View>

                {/* Payment Type Card */}
                <View style={styles.paymentMethodCard}>
                  <View style={styles.paymentCardLeft}>
                    <Ionicons name="wallet-outline" size={20} color={colors.text.primary} />
                    <Text style={styles.paymentMethodLabel}>ငွေပေးချေမှု နည်းလမ်း</Text>
                  </View>
                  <View style={styles.paymentCardRight}>
                    {paymentInfo?.paymentType === 'cash' && (
                      <MaterialCommunityIcons name="currency-usd" size={16} color={colors.text.primary} />
                    )}
                    {selectedPaymentMethod === 'cash-on-delivery' ? (
                      <Text style={styles.paymentMethodValue}>ငွေသား</Text>
                    ) : (
                      <View style={styles.kpayIconContainer}>
                        <Image
                          source={require('../assets/images/kpay.png')}
                          style={styles.kpayIcon}
                          resizeMode="contain"
                        />
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </View>
          </View>
        }
      />

      {/* Bottom Action Buttons */}
      <View style={styles.bottomActions}>
        <Pressable
          style={styles.backActionButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backActionText}>ပြန်စစ်မယ်</Text>
        </Pressable>
        <Pressable
          style={[
            styles.continueActionButton,
            isCreatingOrder && styles.continueActionButtonDisabled,
          ]}
          onPress={handleCreateOrder}
          disabled={isCreatingOrder || !orderItems.length || !orderSummary}
        >
          {isCreatingOrder ? (
            <Text style={styles.continueActionText}>အော်ဒါ တင်နေသည်...</Text>
          ) : (
            <Text style={styles.continueActionText}>အော်ဒါ တင်မယ်</Text>
          )}
        </Pressable>
      </View>
      <StockReview review={review} />
      <OrderLoadingModal visible={isCreatingOrder && !review.state} />
      <DeliveryZoneErrorModal
        title="အော်ဒါကို ပြန်စစ်ပါ"
        visible={showErrorModal}
        onClose={() => {
          setShowErrorModal(false);
          invalidateAddress();
          router.replace('/checkout-step1');
        }}
        message={modalMessage}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
    paddingBottom: 16,
  },
  currentStep: {
    fontSize: 12,
    color: colors.button.primary,
    fontWeight: '900',
    backgroundColor: colors.background.secondary,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 24,
    boxShadow: '0 0 10px 0 rgba(0, 0, 0, 0.1)',
    elevation: 1,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  contactAddressSectionTitle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  contactAddressSection: {
    marginBottom: 24,
  },
  subsectionTitle: {
    fontSize: 16,
    color: colors.text.primary,
    marginBottom: 12,
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  contactCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  contactCard: {
    backgroundColor: colors.background.secondary,
    width: 163,
    height: 106,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    paddingLeft: 26,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border.light,
  },
  contactCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  contactLabel: {
    fontSize: 14,
    fontFamily: 'NotoSansMyanmar-Regular',
    color: colors.text.primary,
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.2,

  },
  contactValue: {
    width: 120,
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text.primary,
  },
  deliverySection: {
    marginBottom: 24,
  },
  deliveryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  deliveryTypeBadge: {
    backgroundColor: '#E5E5E5',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  deliveryTypeText: {
    fontSize: 12,
    color: colors.text.primary,
    fontWeight: '500',
  },
  addressTabs: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  addressTab: {
    width: 49,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border.light,
    borderRadius: 20,
    backgroundColor: '#E5E5E5',
  },
  addressTabActive: {
    backgroundColor: colors.background.secondary,
  },
  addressTabText: {
    fontSize: 14,
    color: colors.text.primary,
    fontWeight: '500',
  },
  addressTabTextActive: {
    color: colors.text.primary,
  },
  locationCards: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  locationCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  locationLabel: {
    fontSize: 14,
    color: '#666666',
    marginTop: 8,
    marginBottom: 4,
  },
  locationValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000000',
    textAlign: 'center',
  },
  exactAddressCard: {
    marginTop: 20,
    height: 127,
    flexDirection: 'column',
    paddingLeft: 20,
    justifyContent: 'center',
    backgroundColor: colors.background.secondary,
    borderWidth: 2,
    borderColor: colors.border.light,
    borderRadius: 20,

  },
  exactAddressLabel: {
    fontSize: 14,
    color: '#666666',
    marginTop: 8,
    marginBottom: 8,
    textAlign: 'center',
  },
  exactAddressValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000000',
    textAlign: 'center',
    lineHeight: 20,
  },
  paymentSection: {
    marginVertical: 24,
  },
  paymentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  changeButton: {
    paddingHorizontal: 16,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#000000',
  },
  changeButtonText: {
    fontSize: 14,
    fontFamily: 'NotoSansMyanmar-Regular',
    color: colors.text.primary,
  },
  paymentMethodDisplay: {
    gap: 12,
  },
  paymentMethodCard: {
    backgroundColor: colors.background.secondary,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingHorizontal: 20,
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paymentCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paymentOptionIconSquare: {
    width: 32,
    height: 32,
    borderWidth: 1,
    borderColor: colors.text.primary,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  paymentMethodLabel: {
    fontSize: 14,
    fontFamily: 'NotoSansMyanmar-Regular',
    color: colors.text.primary,
  },
  kpayIconContainer: {
    marginRight: 12,
  },
  kpayIcon: {
    width: 32,
    height: 32,
  },
  paymentMethodValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text.primary,
    fontFamily: 'NotoSansMyanmar-Regular',
  },
  paymentCardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  purchasedItemsSection: {
    marginTop: 24,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'NotoSansMyanmar-Regular',
    lineHeight: 38,
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  listFooter: {
    paddingTop: 36,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.background.secondary,
  },
  itemQuantity: {
    fontSize: 14,
    color: colors.text.primary,
    minWidth: '8%',
    maxWidth: '25%',
  },
  itemDetails: {
    flex: 1,
    marginLeft: 12,
  },
  itemName: {
    fontSize: 14,
    color: colors.text.primary,

    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  itemWeight: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.text.tertiary,

  },
  itemPrice: {
    maxWidth: '48%',
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
  },
  orderSummarySection: {
    marginBottom: 16,
    backgroundColor: colors.background.secondary,
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  summaryContainer: {
    marginTop: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  summaryLabel: {
    fontSize: 14,
    color: colors.text.tertiary,
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  overweightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weightText: {
    fontSize: 12,
    color: colors.text.tertiary,
    marginLeft: 8,
  },
  grandTotalRow: {
    flexWrap: 'wrap',
    columnGap: 8,
    borderBottomWidth: 0,
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 2,
    borderTopColor: '#E5E5E5',
  },
  grandTotalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  grandTotalValue: {
    marginLeft: 'auto',
    fontSize: 16,
    fontWeight: 'bold',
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
    backgroundColor: colors.background.primary,
    minHeight: 58,
    paddingVertical: 6,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  backActionText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
  },
  continueActionButton: {
    flex: 1,
    backgroundColor: colors.button.primary,
    minHeight: 58,
    paddingVertical: 6,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueActionButtonDisabled: {
    backgroundColor: '#666666',
    opacity: 0.7,
  },
  continueActionText: {
    textAlign: 'center',
    paddingHorizontal: 8,
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
