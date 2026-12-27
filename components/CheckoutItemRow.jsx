import { memo } from 'react';
import { Text, View } from 'react-native';

export const checkoutItemKey = item => String(item.id);

export default memo(function CheckoutItemRow({ item, styles }) {
  return (
    <View style={styles.itemRow}>
      <Text style={styles.itemQuantity}>{item.quantity} ခု</Text>
      <View style={styles.itemDetails}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemWeight}>{item.weight} kg</Text>
      </View>
      <Text style={styles.itemPrice}>
        MMK {(item.price * item.quantity).toLocaleString()}
      </Text>
    </View>
  );
});
