import { memo } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCartStore } from '../store/cartStore';
import { useLiveAddition } from '../hooks/useLiveAddition';
import { colors } from '../constants/colors';
import RemoteImage from './RemoteImage';

function CartItemRow({ item }) {
  const { busy, add } = useLiveAddition();
  const adjustQuantity = useCartStore(state => state.adjustQuantity);

  return (
    <View style={styles.cartItem}>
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
              disabled={busy}
              onPress={() => adjustQuantity(item.id, -1)}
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
              disabled={busy}
              onPress={() => add(item, 1)}
            >
              {busy ? <ActivityIndicator size="small" /> : <Ionicons
                name="add-circle-outline"
                size={22}
                color={colors.button.primary}
              />}
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

export default memo(CartItemRow);

const styles = StyleSheet.create({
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
});
