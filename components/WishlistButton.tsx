import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useWishlistStore, type WishlistItem } from '../store/wishlistStore';

export function WishlistButton({ product, style }: { product: WishlistItem; style?: StyleProp<ViewStyle> }) {
  const isSaved = useWishlistStore((state) =>
    state.items.some((item) => item.id === product.id)
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        isSaved ? `Remove ${product.name} from favorites` : `Add ${product.name} to favorites`
      }
      style={[styles.button, isSaved && styles.active, style]}
      onPress={(event) => {
        event.stopPropagation();
        useWishlistStore.getState().addItem(product);
      }}
    >
      <Ionicons
        name={isSaved ? 'heart' : 'heart-outline'}
        size={20}
        color={isSaved ? '#FF3B30' : '#000000'}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  active: {
    backgroundColor: '#FFF0F0',
  },
});
