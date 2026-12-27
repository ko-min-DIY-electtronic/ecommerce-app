import { hasPendingOrder } from '../../store/checkoutStore';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import CartItemRow from '../../components/CartItemRow';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';
import { colors } from '../../constants/colors';
import PageHeader from '../components/PageHeader';

const renderCartItem = ({ item }) => <CartItemRow item={item} />;
const cartItemKey = item => String(item.id);

export default function Cart() {
  const router = useRouter();
  const items = useCartStore(state => state.items);
  const getTotalPrice = useCartStore(state => state.getTotalPrice);
  const [isNavigating, setIsNavigating] = useState(false);
  const user = useAuthStore(state => state.user);
  const insets = useSafeAreaInsets();
  const listContent = useMemo(() => ({ paddingBottom: 60 + insets.bottom + 16 }), [insets.bottom]);
  const needsAuth = !user;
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

        <FlatList
          style={styles.cartList}
          contentContainerStyle={listContent}
          data={items}
          renderItem={renderCartItem}
          keyExtractor={cartItemKey}
          initialNumToRender={8}
          maxToRenderPerBatch={6}
          windowSize={5}
          showsVerticalScrollIndicator={false}
        />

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
            router.push(hasPendingOrder() ? '/payment_result' : '/terms-and-conditions');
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
  quantityLabel: {
    fontFamily: 'NotoSansMyanmar-Regular',
    fontSize: 12,
    color: colors.text.primary,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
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
