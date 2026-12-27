import CourierNotice from '../components/CourierNotice';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useCartStore } from '../store/cartStore';
import { useCheckoutStore } from '../store/checkoutStore';
import colors from '../constants/colors';
import CheckoutItemRow, { checkoutItemKey } from '../components/CheckoutItemRow';
import PageHeader from './components/PageHeader';
import { reviewCart } from '../utils/checkoutReview.mjs';
import { useMemo, useRef, useState } from 'react';

const renderRow = ({ item }) => <CheckoutItemRow item={item} styles={styles} />;

export default function CheckoutStep2() {
  const router = useRouter();
  const navigating = useRef(false);
  const [isNavigating, setIsNavigating] = useState(false);

  const items = useCartStore(state => state.items);
  const address = useCheckoutStore(state => state.checkoutData.addressInfo);
  const review = useMemo(() => reviewCart(items, address), [items, address]);
  const { totalWeight, subtotal, shippingFee, overweightCharge, grandTotal } =
    review?.orderSummary ?? {};
  const canReview = Boolean(review);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <PageHeader
        title="စစ်ဆေးပါ"
        sticky={false}
        showBackButton={true}
        rightContent="စုစုပေါင်း အဆင့် ၄ ဆင့်"
      />

      <FlatList
        style={styles.content}
        showsVerticalScrollIndicator={false}
        data={review?.orderItems ?? []}
        renderItem={renderRow}
        keyExtractor={checkoutItemKey}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        ListHeaderComponent={
          <>
            {/* Purchased Items Section */}
            <View style={styles.purchasedItemsSection}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleContainer}>
                  <Text style={styles.sectionTitle}>ဝယ်ယူထားသော</Text>
                  <Text style={styles.sectionTitle}>ပစ္စည်းများ</Text>
                </View>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>အဆင့် နံပါတ် ၂</Text>
                </View>
              </View>

              <View style={styles.itemsListHeader}>
                <Text style={styles.itemsListTitle}>ပစ္စည်းများစာရင်း</Text>
                <Text style={styles.itemsCount}>{items.length} ခု </Text>
              </View>
            </View>
          </>
        }
        ListFooterComponent={
          <View style={styles.listFooter}>
            {/* Order Summary Section */}
            <View style={styles.orderSummarySection}>
              <Text style={styles.sectionTitle}>အော်ဒါ အကျဉ်းချုပ်</Text>

              {!canReview ? (
                <Text>အော်ဒါအချက်အလက်များကို အတည်မပြုနိုင်ပါ။ ပြန်သွားပြီး စစ်ဆေးပါ။</Text>
              ) : (
                <View style={styles.summaryContainer}>
                  {address?.policyVersion === 2 ? <CourierNotice summary /> : (<>
                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>စုစုပေါင်း</Text>
                      <Text style={styles.summaryValue}>
                        MMK {subtotal.toLocaleString()}
                      </Text>
                    </View>

                    <View style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>ပို့ဆောင်ခ</Text>
                      <Text style={styles.summaryValue}>
                        MMK {shippingFee.toLocaleString()}
                      </Text>
                    </View>

                    {totalWeight > 2 && (
                      <View style={styles.summaryRow}>
                        <View style={styles.overweightRow}>
                          <Text style={styles.summaryLabel}>ဝန်ပိုကြေး</Text>
                          <Text style={styles.weightText}>
                            {totalWeight.toFixed(1)} KG
                          </Text>
                        </View>
                        <Text style={styles.summaryValue}>
                          MMK {overweightCharge.toLocaleString()}
                        </Text>
                      </View>
                    )}
                  </>)}
                  <View style={[styles.summaryRow, styles.grandTotalRow]}>
                    <Text style={styles.grandTotalLabel}>{address?.policyVersion === 2 ? 'ပစ္စည်းဖိုး စုစုပေါင်း' : 'စုစုပေါင်း'}</Text>
                    <Text style={styles.grandTotalValue}>
                      MMK {grandTotal.toLocaleString()}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>
        }
      />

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
          style={[styles.confirmActionButton, (isNavigating || !canReview) && { opacity: 0.7 }]}
          disabled={isNavigating || !canReview}
          onPress={() => {
            if (navigating.current || !canReview) return;
            const cart = useCartStore.getState();
            const checkout = useCheckoutStore.getState();
            if (cart.items !== items || address !== checkout.checkoutData.addressInfo) return;
            navigating.current = true;
            setIsNavigating(true);
            checkout.setReview(review, cart.revision);
            router.push('/checkout-step3');
            setTimeout(() => { navigating.current = false; setIsNavigating(false); }, 1000);
          }}
        >
          {isNavigating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.confirmActionText}>မှန်ကန်ပါတယ်</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  topBar: {
    backgroundColor: '#333333',
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  topBarText: {
    color: '#FFFFFF',
    fontSize: 14,
    textAlign: 'center',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
    flex: 1,
    marginLeft: 16,
  },
  progressInfo: {
    alignItems: 'flex-end',
  },
  totalSteps: {
    fontSize: 12,
    color: '#666666',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  purchasedItemsSection: {
    marginTop: 24,
    marginBottom: 32,
  },
  sectionTitleContainer: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
    paddingBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'NotoSansMyanmar-Regular',
    lineHeight: 38,
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  stepBadge: {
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
  stepBadgeText: {
    fontSize: 12,
    color: colors.button.primary,
    fontWeight: '900',
  },
  itemsListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  itemsListTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000000',
  },
  itemsCount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  listFooter: {
    paddingTop: 48,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  itemQuantity: {
    fontSize: 14,
    color: '#666666',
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
    color: colors.text.secondary,
  },
  itemPrice: {
    maxWidth: '48%',
    fontSize: 14,
    fontWeight: '600',
    color: '#000000',
  },
  summaryContainer: {
    marginTop: 12,
  },
  orderSummarySection: {
    marginBottom: 32,
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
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
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000000',
    fontFamily: 'NotoSansMyanmar-Regular',
  },
  overweightRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weightText: {
    fontSize: 12,
    color: '#666666',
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
    backgroundColor: colors.background.secondary,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
  backActionButton: {
    flex: 1,
    backgroundColor: colors.background.primary,
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  backActionText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
  },
  confirmActionButton: {
    flex: 1,
    backgroundColor: colors.button.primary,
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
  },
  confirmActionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
