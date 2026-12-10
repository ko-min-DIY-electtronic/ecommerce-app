import { formatCurrency } from '../../utils/currency';
import { View, Text, StyleSheet, Pressable, FlatList } from 'react-native';
import { RemoteImage } from '../../components/RemoteImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useWishlistStore } from '../../store/wishlistStore';
import { useState } from 'react';
import { useProfileStore } from '../../store/profileStore';
import { ProfileDialog, type ProfileDialogContent } from '../../components/ProfileDialog';

const ORDERS = [
  {
    id: 1,
    date: '2024-02-15',
    status: 'Delivered',
    total: 299.99,
    items: [
      {
        name: 'Premium Wireless Headphones',
        quantity: 1,
      },
    ],
  },
  {
    id: 2,
    date: '2024-02-10',
    status: 'In Transit',
    total: 399.98,
    items: [
      {
        name: 'Modern Minimalist Watch',
        quantity: 2,
      },
    ],
  },
];

function FavoritesBadge() {
  const count = useWishlistStore((state) => state.items.length);
  if (count === 0) return null;

  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{count}</Text>
    </View>
  );
}

export default function Profile() {
  const name = useProfileStore((state) => state.name);
  const email = useProfileStore((state) => state.email);
  const active = useProfileStore((state) => state.active);
  const useDemoProfile = useProfileStore((state) => state.useDemoProfile);
  const [dialog, setDialog] = useState<ProfileDialogContent | null>(null);

  if (!active) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.name}>Guest</Text>
          <Text style={styles.email}>Demo profile logged out</Text>
          <Pressable accessibilityRole="button" style={styles.menuItem} onPress={useDemoProfile}>
            <Text style={styles.menuItemText}>Use demo profile</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={ORDERS}
        keyExtractor={(order) => order.id.toString()}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
        ListHeaderComponent={
          <>
            {/* Profile Header */}
            <View style={styles.header}>
              <View style={styles.profileImageContainer}>
                <RemoteImage
                  uri="https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=800&q=80"
                  size="thumbnail"
                  alt="Profile photo"
                  style={styles.profileImage}
                />
              </View>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.email}>{email}</Text>
            </View>

            {/* Account Settings */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Account Settings</Text>
              <Pressable accessibilityRole="button" style={styles.menuItem} onPress={() => setDialog('edit')}>
                <Ionicons name="person-outline" size={24} color="#FFFFFF" />
                <Text style={styles.menuItemText}>Edit Profile</Text>
                <Ionicons name="chevron-forward" size={24} color="#666666" />
              </Pressable>
              <Pressable
                style={styles.menuItem}
                onPress={() => router.push('/favorites')}>
                <Ionicons name="heart-outline" size={24} color="#FFFFFF" />
                <Text style={styles.menuItemText}>Favorites</Text>
                <FavoritesBadge />
                <Ionicons name="chevron-forward" size={24} color="#666666" />
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.menuItem} onPress={() => setDialog('shipping')}>
                <Ionicons name="location-outline" size={24} color="#FFFFFF" />
                <Text style={styles.menuItemText}>Shipping Address</Text>
                <Ionicons name="chevron-forward" size={24} color="#666666" />
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.menuItem} onPress={() => setDialog('payment')}>
                <Ionicons name="card-outline" size={24} color="#FFFFFF" />
                <Text style={styles.menuItemText}>Payment Methods</Text>
                <Ionicons name="chevron-forward" size={24} color="#666666" />
              </Pressable>
            </View>
            <Text style={[styles.sectionTitle, styles.orderHeading]}>Recent Orders</Text>
          </>
        }
        renderItem={({ item: order }) => (
          <View style={styles.orderRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={`View sample order ${order.id}`} style={styles.orderItem} onPress={() => setDialog(order)}>
              <View style={styles.orderHeader}>
                <Text style={styles.orderDate}>Order • {order.date}</Text>
                <Text style={[
                  styles.orderStatus,
                  { color: order.status === 'Delivered' ? '#00C853' : '#FF9800' }
                ]}>{order.status}</Text>
              </View>
              {order.items.map((item, index) => (
                <Text key={index} style={styles.orderItemText}>
                  {item.quantity}x {item.name}
                </Text>
              ))}
              <Text style={styles.orderTotal}>Total: {formatCurrency(order.total)}</Text>
            </Pressable>
          </View>
        )}
        ListFooterComponent={
          <Pressable accessibilityRole="button" style={styles.logoutButton} onPress={() => setDialog('logout')}>
            <Ionicons name="log-out-outline" size={24} color="#FF3B30" />
            <Text style={styles.logoutText}>Log Out</Text>
          </Pressable>
        }
      />
      {dialog !== null && <ProfileDialog content={dialog} onClose={() => setDialog(null)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 110,
  },
  orderHeading: {
    marginTop: 20,
    marginHorizontal: 20,
  },
  orderRow: {
    paddingHorizontal: 20,
  },
  header: {
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  profileImageContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    overflow: 'hidden',
    marginBottom: 16,
  },
  profileImage: {
    width: '100%',
    height: '100%',
  },
  name: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  email: {
    fontSize: 16,
    color: '#999999',
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  menuItemText: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
    marginLeft: 12,
  },
  badge: {
    backgroundColor: '#FF3B30',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginRight: 8,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  orderItem: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  orderDate: {
    fontSize: 14,
    color: '#999999',
  },
  orderStatus: {
    fontSize: 14,
    fontWeight: '500',
  },
  orderItemText: {
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 4,
  },
  orderTotal: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 8,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    margin: 20,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF3B30',
    marginLeft: 8,
  },
});
