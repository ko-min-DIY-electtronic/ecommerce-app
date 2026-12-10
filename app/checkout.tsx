import { formatCurrency } from '../utils/currency';
import { useRef, useState } from 'react';
import {
  FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { RemoteImage } from '../components/RemoteImage';
import { useCartStore, type CartItem } from '../store/cartStore';
import { useProfileStore } from '../store/profileStore';

interface DemoOrder {
  reference: string;
  items: CartItem[];
  total: number;
  name: string;
  phone: string;
  address: string;
}

export default function Checkout() {
  const items = useCartStore((state) => state.items);
  const [name, setName] = useState(() => useProfileStore.getState().name);
  const [phone, setPhone] = useState(() => useProfileStore.getState().phone);
  const [address, setAddress] = useState(() => useProfileStore.getState().address);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<DemoOrder | null>(null);
  const submitted = useRef(false);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const placeDemoOrder = () => {
    if (submitted.current) return;
    if (!name.trim() || !address.trim() || !phone.trim()) {
      setError('Enter your name, phone number and delivery address.');
      return;
    }
    if (!/^[+\d\s()-]+$/.test(phone) || phone.replace(/\D/g, '').length < 7 ||
        phone.replace(/\D/g, '').length > 15) {
      setError('Enter a valid phone number with 7–15 digits.');
      return;
    }
    const currentItems = useCartStore.getState().items;
    if (currentItems.length === 0) {
      setError('Your cart is empty.');
      return;
    }
    submitted.current = true;
    setOrder({
      reference: `DEMO-${Date.now()}`,
      items: currentItems.map((item) => ({ ...item })),
      total: currentItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
      name: name.trim(), phone: phone.trim(), address: address.trim(),
    });
    useCartStore.getState().clearCart();
  };

  const close = () => {
    if (order) router.replace('/');
    else if (router.canGoBack()) router.back();
    else router.replace('/cart');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close checkout" onPress={close} style={styles.back}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.title}>{order ? 'Demo order confirmed' : 'Checkout'}</Text>
      </View>
      {!order && items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.title}>Your cart is empty</Text>
          <Pressable accessibilityRole="button" style={styles.button} onPress={() => router.replace('/')}>
            <Text style={styles.buttonText}>Continue shopping</Text>
          </Pressable>
        </View>
      ) : (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList
            data={order ? order.items : items}
            keyExtractor={(item) => String(item.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
            ListHeaderComponent={
              <View>
                <Text style={styles.notice}>
                  {order
                    ? 'Demo order only. No payment was taken and no delivery will be arranged.'
                    : 'Demo checkout. No payment will be taken and no order will be sent.'}
                </Text>
                {order ? (
                  <View>
                    <Text style={styles.label}>{order.reference}</Text>
                    <Text style={styles.title}>Delivery details</Text>
                    <Text style={styles.label}>{order.name}</Text>
                    <Text style={styles.label}>{order.phone}</Text>
                    <Text style={styles.label}>{order.address}</Text>
                  </View>
                ) : (
                  <View>
                    <Text style={styles.title}>Delivery details</Text>
                    <Text style={styles.label}>Full name</Text>
                    <TextInput accessibilityLabel="Full name" value={name} onChangeText={setName} style={styles.input} autoComplete="name" />
                    <Text style={styles.label}>Phone number</Text>
                    <TextInput accessibilityLabel="Phone number" value={phone} onChangeText={setPhone} style={styles.input} keyboardType="phone-pad" autoComplete="tel" />
                    <Text style={styles.label}>Delivery address</Text>
                    <TextInput accessibilityLabel="Delivery address" value={address} onChangeText={setAddress} style={[styles.input, styles.address]} multiline textAlignVertical="top" />
                    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
                  </View>
                )}
                <Text style={[styles.title, styles.summaryTitle]}>Order summary</Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.item}>
                <RemoteImage uri={item.image} size="thumbnail" alt={item.name} style={styles.image} />
                <View style={styles.itemDetails}>
                  <Text style={styles.label}>{item.name}</Text>
                  <Text style={styles.muted}>{item.quantity} × {formatCurrency(item.price)}</Text>
                </View>
                <Text style={styles.label}>{formatCurrency(item.price * item.quantity)}</Text>
              </View>
            )}
            ListFooterComponent={
              <View>
                <View style={styles.total}>
                  <Text style={styles.title}>Total</Text>
                  <Text style={styles.title}>{formatCurrency(order ? order.total : total)}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  style={styles.button}
                  onPress={order ? () => router.replace('/') : placeDemoOrder}
                >
                  <Text style={styles.buttonText}>{order ? 'Continue shopping' : 'Place demo order'}</Text>
                </Pressable>
              </View>
            }
          />
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#333333' },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  title: { color: '#FFFFFF', fontSize: 20, fontWeight: '600' },
  content: { padding: 20, paddingBottom: 40 },
  notice: { color: '#CCCCCC', lineHeight: 22, marginBottom: 24 },
  label: { color: '#FFFFFF', fontSize: 16, marginVertical: 8 },
  input: { backgroundColor: '#1A1A1A', color: '#FFFFFF', borderWidth: 1, borderColor: '#666666', borderRadius: 10, padding: 12, fontSize: 16 },
  address: { minHeight: 88 },
  error: { color: '#FF7676', marginTop: 12 },
  summaryTitle: { marginTop: 24, marginBottom: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#333333' },
  image: { width: 56, height: 56, borderRadius: 8 },
  itemDetails: { flex: 1 },
  muted: { color: '#999999' },
  total: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 24 },
  button: { padding: 16, backgroundColor: '#FFFFFF', borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#000000', fontSize: 16, fontWeight: '600' },
  empty: { flex: 1, justifyContent: 'center', padding: 24, gap: 24 },
});
