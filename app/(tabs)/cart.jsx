import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import RemoteImage from '../../components/RemoteImage';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';
import { colors } from '../../constants/colors';
import PageHeader from '../components/PageHeader';

export default function Cart() {
  const router = useRouter();
  const { items, updateQuantity, getTotalPrice } = useCartStore();
  const [isNavigating, setIsNavigating] = useState(false);
  // console.log('items', items);
  const { user } = useAuthStore();
  const insets = useSafeAreaInsets();
  const tabBarHeight = 60 + insets.bottom + 16;
  // Check if user needs to authenticate (no user object means guest or not authenticated)
  const needsAuth = !user;
  // Show auth modal for users who need to authenticate
  if (needsAuth) {
    return (
      <SafeAreaView style={styles.container}>
        <PageHeader title="စျေးခြင်း" sticky={false} backIcon={true} />
        <View style={styles.emptyContainer}>
          <Ionicons name="person-outline" size={64} color="#666666" />
          <Text style={styles.emptyText}>
            Please login to view your profile
          </Text>
          <Pressable
            style={styles.loginButton}
            onPress={() => router.push('/auth/login')}
          >
            <Text style={styles.loginButtonText}>Login</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <PageHeader title="စျေးခြင်း" sticky={false} backIcon={true} />
        <View style={styles.emptyCart}>
          <Ionicons name="cart-outline" size={64} color={colors.text.primary} />
          <Text style={styles.emptyCartText}>
            စျေးခြင်းထဲမှာ ပစ္စည်းမရှိသေးပါ
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <PageHeader title="စျေးခြင်း" sticky={false} backIcon={true} />
      <View style={styles.content}>
        <View style={styles.sectionTitleContainer}>
          <Text style={styles.sectionTitle}>ပစ္စည်းများစာရင်း</Text>
          <Text style={styles.quantityLabel}>အရေအတွက် {items.length} ခု</Text>
        </View>

        <ScrollView
          style={styles.cartList}
          contentContainerStyle={{ paddingBottom: tabBarHeight }}
          showsVerticalScrollIndicator={false}
        >
          {items.map((item) => (
            <View key={item.id} style={styles.cartItem}>
              {item.image ? (
                <RemoteImage uri={item.image} style={styles.itemImage} accessibilityLabel={item.name} />
              ) : (
                <View style={[styles.itemImage, styles.placeholderImage]}>
                  <Ionicons name="image-outline" size={24} color="#CCCCCC" />
                </View>
              )}
              <View style={styles.itemInfo}>
                <View style={styles.itemDetails}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.itemName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.itemPriceSmall}>
                      MMK {item.price.toLocaleString()}
                    </Text>
                  </View>
                  <Text style={styles.itemPrice}>
                    MMK {(item.price * item.quantity).toLocaleString()}
                  </Text>
                </View>
                <View style={styles.quantityRow}>
                  <View style={styles.quantityContainer}>
                    <Pressable
                      style={styles.quantityButton}
                      onPress={() => {
                        updateQuantity(item.id, item.quantity - 1);
                      }}
                    >
                      <Ionicons
                        name="remove-circle-outline"
                        size={22}
                        color={colors.button.primary}
                      />
                    </Pressable>

                    <Text style={styles.quantityText}>{item.quantity} ခု</Text>
                    <Pressable
                      style={styles.quantityButton}
                      onPress={() => updateQuantity(item.id, item.quantity + 1)}
                    >
                      <Ionicons
                        name="add-circle-outline"
                        size={22}
                        color={colors.button.primary}
                      />
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.totalSection}>
          <Text style={styles.totalLabel}>စုစုပေါင်း</Text>
          <Text style={styles.totalAmount}>
            MMK {getTotalPrice().toLocaleString()}
          </Text>
        </View>
      </View>
      <View style={styles.checkoutButtonContainer}>
        <TouchableOpacity
          style={[styles.checkoutButton, isNavigating && { opacity: 0.7 }]}
          disabled={isNavigating}
          onPress={() => {
            if (isNavigating) return;
            setIsNavigating(true);
            router.push('/terms-and-conditions');
            setTimeout(() => setIsNavigating(false), 1000);
          }}
        >
          {isNavigating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.checkoutButtonText}>ပိုက်ဆံရှင်းမယ်</Text>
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
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
    fontFamily: 'NotoSansMyanmar-Regular',
    marginVertical: 16,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  cartList: {
    flex: 1,
  },
  cartItem: {
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomColor: colors.border.light,
    borderBottomWidth: 1,
  },
  itemImage: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    marginRight: 16,
  },
  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  itemInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  itemDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 4,
  },
  itemWeight: {
    fontSize: 14,
    color: colors.text.primary,
    marginBottom: 12,
  },
  itemPriceSmall: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  quantityLabel: {
    fontFamily: 'NotoSansMyanmar-Regular',
    fontSize: 12,
    color: colors.text.primary,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  quantityContainer: {
    borderRadius: 50,
    width: '100%',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    paddingHorizontal: 12,
    paddingVertical: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quantityButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityButtonText: {
    fontSize: 18,
    color: '#000000',
    fontWeight: 'bold',
  },
  quantityText: {
    fontSize: 14,
    marginHorizontal: 16,
    color: '#000000',
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000000',
  },
  totalSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.background.secondary,
    paddingVertical: 20,
    paddingHorizontal: 12,
    marginBottom: 16,
    borderRadius: 20,
    marginTop: 16,
    elevation: 1,
    shadowColor: colors.button.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000000',
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000000',
  },
  checkoutButtonContainer: {
    width: '100%',
    backgroundColor: '#F5F5F5',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E5E5',
    marginBottom: 60,
  },
  checkoutButton: {
    backgroundColor: colors.button.primary,
    paddingVertical: 16,
    borderRadius: 50,
    alignItems: 'center',
  },
  checkoutButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 18,
    color: '#666666',
    marginTop: 16,
    textAlign: 'center',
  },
  loginButton: {
    backgroundColor: colors.button.primary,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 50,
    alignItems: 'center',
    marginTop: 24,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  emptyCart: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCartText: {
    fontSize: 18,
    color: '#666666',
    marginTop: 16,
    width: '100%',
    textAlign: 'center',
  },
});
