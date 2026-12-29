import GuestCheckoutForm from '../components/checkout/GuestCheckoutForm';
import GuestLocationPicker from '../components/checkout/GuestLocationPicker';
import { useQuery } from '@tanstack/react-query';
import { guestOptions, guestZone } from '../services/order/guest';
import { editGuest, guestLocations, guestPhone, validateGuest } from '../utils/guestCheckout.mjs';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Keyboard,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Animated,
  Easing,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuthStore } from '../store/authStore';
import { useCheckoutStore } from '../store/checkoutStore';
import { useAddresses } from '../hooks/useAddresses';
import { matchesAddress, resolveDelivery } from '../utils/checkoutDelivery.mjs';
import { useCartStore } from '../store/cartStore';
import { getDeliveries } from '../services/delivery/getDeliveries';
import { getDeliveryZone } from '../services/delivery/getDeliveryZone';
import PageHeader from './components/PageHeader';
import { colors } from '../constants/colors';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DeliveryZoneErrorModal from './components/DeliveryZoneErrorModal';

const SkeletonItem = ({ style }) => {
  const animatedValue = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(animatedValue, {
        toValue: 1,
        duration: 1000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(animatedValue, {
        toValue: 0,
        duration: 1000,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [animatedValue]);

  const opacity = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <Animated.View
      style={[
        {
          backgroundColor: '#E1E9EE',
          borderRadius: 4,
        },
        style,
        { opacity },
      ]}
    />
  );
};

export default function CheckoutStep1() {
  const sessionId = useCartStore(state => state.session);
  const user = useAuthStore(state => state.user);
  // Never reuse a mounted guest form across authentication transitions.
  return <CheckoutDetails key={sessionId} sessionId={sessionId} user={user} />;
}

function CheckoutDetails({ user, sessionId }) {
  const router = useRouter();
  const contact = useCheckoutStore(state => state.checkoutData.contactInfo);
  const resetDelivery = useCheckoutStore(state => state.resetDelivery);
  const saved = useCheckoutStore(state => state.checkoutData.addressInfo);
  const { addresses: userAddresses, focused, loading, error, retry } = useAddresses();
  const [values, setValues] = useState(() => {
    const guest = !user && saved?.addressType === 'guest';
    return {
      name: guest ? contact?.name ?? '' : '', phone: guest ? contact?.phoneNumber ?? '' : '',
      city: guest ? saved.city : '', township: guest ? saved.township : '',
      fullAddress: guest ? saved.fullAddress : '',
    };
  });
  const [submitted, setSubmitted] = useState(false);
  const zones = useQuery({
    queryKey: ['guest-zones', sessionId],
    queryFn: async () => (await guestOptions()).zones,
    enabled: !user && focused,
    retry: false, gcTime: 0, networkMode: 'always',
  });
  const locations = React.useMemo(
    () => guestLocations(zones.data ?? [], values.city), [zones.data, values.city],
  );
  const zoneError = zones.isError || !locations.cities.length;
  const errors = user ? {} : validateGuest(values, locations);
  const scroll = useRef(null);
  const [selectedAddressType, setSelectedAddressType] = useState(saved?.addressId ?? null);
  const inFlight = useRef(null);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [modalMessage, setModalMessage] = useState('');
  const [isNavigating, setIsNavigating] = useState(false);

  const addressTypes = (user ? userAddresses : []).map((address) => ({
    key: address._id,
    label: address.note,
  }));

  const currentAddress = user && selectedAddressType
    ? userAddresses.find(row => row._id === selectedAddressType)
    : userAddresses[0];

  useFocusEffect(useCallback(() => {
    setIsNavigating(false);
    return () => { inFlight.current = null; };
  }, []));

  useEffect(() => {
    if (!user || !focused || loading || error) return;
    if (!selectedAddressType && currentAddress) setSelectedAddressType(currentAddress._id);
    if (saved && !matchesAddress(saved, currentAddress)) resetDelivery();
  }, [user, focused, loading, error, selectedAddressType, currentAddress, saved, resetDelivery]);

  const selectAddress = id => {
    if (id === selectedAddressType) return;
    inFlight.current = null;
    setIsNavigating(false);
    resetDelivery();
    setSelectedAddressType(id);
  };

  const disabled = isNavigating || (user
    ? loading || Boolean(error) || !currentAddress
    : zones.isFetching || zoneError);
  const proceed = async () => {
    if (disabled || inFlight.current) return;
    if (sessionId !== useCartStore.getState().session) return;
    if (!user) {
      Keyboard.dismiss();
      setSubmitted(true);
      if (Object.keys(errors).length) {
        if (errors.name || errors.phone) scroll.current?.scrollTo({ y: 0 });
        else scroll.current?.scrollToEnd();
        return;
      }
    }
    const request = {};
    inFlight.current = request;
    const current = () => inFlight.current === request &&
      useCartStore.getState().session === sessionId &&
      useCartStore.getState().owner === (user?._id ?? null) &&
      useAuthStore.getState().user?._id === user?._id;
    setIsNavigating(true);
    try {
      const rates = !user ? await guestZone(values) : await resolveDelivery(currentAddress, getDeliveryZone, getDeliveries);
      if (!current()) return;
      const checkout = useCheckoutStore.getState();
      checkout.resetDelivery();
      checkout.setContactInfo(user
        ? { name: user.userName, phoneNumber: user.phoneNumber }
        : { name: values.name.trim(), phoneNumber: guestPhone(values.phone) });
      checkout.setAddressInfo({
        addressId: user ? currentAddress._id : rates.deliveryZone,
        addressType: user ? currentAddress._id : 'guest',
        city: user ? currentAddress.city : values.city,
        township: user ? currentAddress.township : values.township,
        fullAddress: user ? currentAddress.address : values.fullAddress.trim(),
        deliveryType: 'ဂိတ်ချနဲ့ ပို့မယ်',
        ...rates,
      });
      router.push('/checkout-step2');
    } catch (error) {
      if (!current()) return;
      inFlight.current = null;
      setIsNavigating(false);
      if (!user && error?.message === 'Zone unavailable') void zones.refetch();
      setModalMessage(error?.message === 'Zone unavailable'
        ? 'ဤလိပ်စာသို့ ပို့ဆောင်၍ မရပါ။ အခြားလိပ်စာ ရွေးပါ။'
        : 'ပို့ဆောင်နိုင်မှု မစစ်နိုင်သေးပါ။ ထပ်မံကြိုးစားပါ။');
      setShowErrorModal(true);
    }
  };

  const registeredDetails = user && (
    <>
        {/* Contact Information */}
        <View style={styles.contactSection}>
          <Text style={styles.subsectionTitle}>ဆက်သွယ်ရန်</Text>
          <View style={styles.contactCards}>
            {loading ? (
              <>
                <SkeletonItem style={styles.contactCard} />
                <SkeletonItem style={styles.contactCard} />
              </>
            ) : (
              <>
                <View style={styles.contactCard}>
                  <View style={styles.contactCardHeader}>
                    <MaterialCommunityIcons
                      name="account-circle-outline"
                      size={17}
                      color="black"
                    />
                    <Text style={styles.contactLabel}>နာမည်</Text>
                  </View>
                  <Text style={styles.contactValue}>{user.userName}</Text>
                </View>
                <View style={styles.contactCard}>
                  <View style={styles.contactCardHeader}>
                    <MaterialCommunityIcons
                      name="phone-outline"
                      size={17}
                      color="black"
                    />
                    <Text style={styles.contactLabel}>ဖုန်းနံပါတ်</Text>
                  </View>
                  <Text style={styles.contactValue}>{user.phoneNumber}</Text>
                </View>
              </>
            )}
          </View>
        </View>

        {/* Delivery Address */}
        <View style={styles.deliverySection}>
          <View style={styles.deliveryHeader}>
            <Text style={styles.subsectionTitle}>
              ပို့ဆောင်ရမဲ့ နေရပ်လိပ်စာ
            </Text>

            <Pressable
              style={styles.addButton}
              onPress={() => router.push('/add-address')}
            >
              <Text style={styles.addButtonText}>လိပ်စာ ထည့်မယ်</Text>
            </Pressable>
          </View>

          {!loading && !error && !currentAddress && (
            <Text>{userAddresses.length ? 'လိပ်စာ ပြန်ရွေးပါ။' : 'လိပ်စာ ထည့်ပေးပါ။'}</Text>
          )}
          {/* Address Type Tabs */}
          {addressTypes.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.addressTabs}
              contentContainerStyle={styles.addressTabsContent}
            >
              {addressTypes.map((type) => (
                <Pressable
                  key={type.key}
                  style={[
                    styles.addressTab,
                    selectedAddressType === type.key && styles.addressTabActive,
                  ]}
                  onPress={() => selectAddress(type.key)}
                >
                  <Text
                    style={[
                      styles.addressTabText,
                      selectedAddressType === type.key &&
                        styles.addressTabTextActive,
                    ]}
                  >
                    {type.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {/* Location Cards */}
          <View style={styles.contactCards}>
            {loading ? (
              <>
                <SkeletonItem style={styles.contactCard} />
                <SkeletonItem style={styles.contactCard} />
              </>
            ) : (
              <>
                <View style={styles.contactCard}>
                  <View style={styles.contactCardHeader}>
                    <MaterialCommunityIcons
                      name="city"
                      size={17}
                      color="black"
                    />
                    <Text style={styles.contactLabel}>မြို့</Text>
                  </View>
                  <Text style={styles.contactValue}>
                    {currentAddress?.city || 'Not provided'}
                  </Text>
                </View>
                <View style={styles.contactCard}>
                  <View style={styles.contactCardHeader}>
                    <MaterialIcons
                      name="other-houses"
                      size={17}
                      color="black"
                    />
                    <Text style={styles.contactLabel}>မြို့နယ်</Text>
                  </View>
                  <Text style={styles.contactValue}>
                    {currentAddress?.township || 'Not provided'}
                  </Text>
                </View>
              </>
            )}
          </View>

          {/* Exact Address */}
          {loading ? (
            <SkeletonItem style={styles.exactAddressCard} />
          ) : (
            <View style={styles.exactAddressCard}>
              <View style={styles.contactCardHeader}>
                <Ionicons name="location-outline" size={17} color="black" />
                <Text style={styles.contactLabel}>
                  ပို့ဆောင်ရန် လိပ်စာ အတိအကျ
                </Text>
              </View>

              <Text style={styles.contactValue}>
                {currentAddress?.address || 'No address provided'}
              </Text>
            </View>
          )}
        </View>
    </>
  );

  return (
    <SafeAreaView style={styles.container}>
      <PageHeader
        title="စစ်ဆေးပါ"
        showBackButton={true}
        rightContent="စုစုပေါင်း အဆင့် ၄ ဆင့်"
      />

      <ScrollView
        ref={scroll}
        automaticallyAdjustKeyboardInsets={!user}
        keyboardShouldPersistTaps={user ? 'never' : 'handled'}
        style={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Important Information Section */}
        <View style={styles.importantInfoSection}>
          <View style={[styles.sectionTitleContainer, !user && styles.guestTitle]}>
            <Text style={styles.sectionTitle}>အရေးကြီးသော </Text>
            <Text style={styles.sectionTitle}>အချက်အလက်များ</Text>
          </View>
          <View style={[styles.currentStepBadge, !user && styles.guestBadge]}>
            <Text style={styles.currentStepText}>အဆင့် နံပါတ် ၁</Text>
          </View>
        </View>

        {user && error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={retry}><Text>ပြန်စစ်မယ်</Text></Pressable>
          </View>
        )}

        {!user ? (
          <GuestCheckoutForm
            values={values}
            busy={isNavigating}
            errors={submitted ? errors : {}}
            onChange={(field, value) => setValues(prev => editGuest(prev, field, value))}
          >
            {zones.isFetching ? (
              <ActivityIndicator style={styles.deliverySection} color={colors.primary} accessibilityLabel="မြို့နယ်စာရင်း ရယူနေသည်" />
            ) : zoneError ? (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{zones.isError
                  ? 'မြို့နှင့် မြို့နယ်စာရင်း ရယူ၍ မရသေးပါ။'
                  : 'လတ်တလော ပို့ဆောင်နိုင်သော မြို့နယ် မရှိသေးပါ။'}</Text>
                <Pressable accessibilityRole="button" style={styles.retry} onPress={() => zones.refetch()}>
                  <Text style={styles.addButtonText}>ပြန်စစ်မယ်</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <GuestLocationPicker label="မြို့" icon="business-outline"
                  value={values.city} options={locations.cities} disabled={isNavigating}
                  error={submitted && errors.city}
                  onSelect={city => setValues(prev => editGuest(prev, 'city', city))} />
                <GuestLocationPicker label="မြို့နယ်" icon="home-outline"
                  value={values.township} options={locations.townships} disabled={isNavigating}
                  error={submitted && errors.township}
                  onSelect={township => setValues(prev => editGuest(prev, 'township', township))} />
              </>
            )}
          </GuestCheckoutForm>
        ) : (
          registeredDetails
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
          style={[styles.confirmActionButton, disabled && { opacity: 0.7 }]}
          disabled={disabled}
          onPress={proceed}
        >
          {isNavigating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.confirmActionText}>မှန်ကန်ပါတယ်</Text>
          )}
        </TouchableOpacity>
      </View>
      <DeliveryZoneErrorModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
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
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTop: {
    marginTop: 20,
  },
  screenTitle: {
    fontSize: 16,
    color: '#666666',
    marginBottom: 8,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    marginBottom: 4,
  },
  importantInfoSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  sectionTitleContainer: {
    marginVertical: 20,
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
  guestTitle: {
    flexShrink: 1,
    marginRight: 8,
  },
  guestBadge: {
    paddingHorizontal: 12,
  },
  currentStepText: {
    color: colors.text.primary,
    fontSize: 12,
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  contactSection: {
    marginBottom: 24,
  },
  subsectionTitle: {
    color: colors.text.primary,
    fontSize: 16,
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
    marginBottom: 12,
  },
  contactCards: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  addButton: {
    backgroundColor: '#4A4A4A',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'NotoSansMyanmar-Regular',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  contactCard: {
    backgroundColor: colors.background.secondary,
    width: 163,
    height: 106,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    paddingHorizontal: 20,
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
    marginBottom: 16,
  },
  addressTabsContent: {
    flexDirection: 'row',
    gap: 8,
  },
  addressTab: {
    paddingHorizontal: 12,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.border.light,
    borderRadius: 20,
    backgroundColor: '#E5E5E5',
    opacity: 0.3,
  },
  addressTabActive: {
    backgroundColor: colors.background.secondary,
    borderColor: colors.border.light,
    opacity: 1,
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
    paddingHorizontal: 20,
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
    backgroundColor: colors.button.light,
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: 'center',
  },
  backActionText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000000',
  },
  confirmActionButton: {
    flex: 1,
    backgroundColor: colors.button.primary,
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: 'center',
  },
  confirmActionText: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.text.light,
  },
  retry: {
    alignSelf: 'center', marginTop: 10, paddingHorizontal: 18, paddingVertical: 10,
    backgroundColor: colors.button.primary, borderRadius: 24,
  },
  errorContainer: {
    backgroundColor: '#FFE6E6',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FFB3B3',
  },
  errorText: {
    color: '#D32F2F',
    fontSize: 14,
    textAlign: 'center',
  },
});
