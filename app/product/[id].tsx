import { formatCurrency } from '../../utils/currency';
import { useLocalSearchParams, router } from 'expo-router';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProductImageGallery } from '../../components/ProductImageGallery';
import { WishlistButton } from '../../components/WishlistButton';
import { getProductById } from '../../data/products';
import { useCartStore } from '../../store/cartStore';

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const product = getProductById(id);
  const addItem = useCartStore((state) => state.addItem);

  const header = (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close product details"
        style={styles.closeButton}
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
      >
        <Ionicons name="close" size={24} color="#FFFFFF" />
      </Pressable>
      <Text style={styles.headerTitle}>Product details</Text>
      {product ? (
        <WishlistButton
          product={{
            id: product.id,
            name: product.name,
            brand: product.brand,
            price: product.price,
            image: product.image,
          }}
          style={styles.headerWishlist}
        />
      ) : <View style={styles.closeButton} />}
    </View>
  );

  if (!product) {
    return (
      <SafeAreaView style={styles.container}>
        {header}
        <Text style={styles.errorText}>Product not found</Text>
      </SafeAreaView>
    );
  }

  const rating = product.rating;
  const hasRating = typeof rating === 'number' && Number.isFinite(rating) && rating >= 0 && rating <= 5;
  const reviews = product.reviews;
  const hasReviews = typeof reviews === 'number' && Number.isSafeInteger(reviews) && reviews >= 0;

  const handleAddToCart = () => {
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
    });
    router.push('/cart');
  };

  return (
    <SafeAreaView style={styles.container}>
      {header}
      <ScrollView>
        <ProductImageGallery
          key={product.id}
          images={product.images}
          productName={product.name}
        />

        {/* Product Info */}
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{product.name}</Text>
          {(hasRating || hasReviews) && (
            <View style={styles.ratingContainer}>
              {hasRating && (
                <View style={styles.stars} accessibilityLabel={`Rated ${rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={
                        star <= Math.floor(rating)
                          ? 'star'
                          : 'star-outline'
                      }
                      size={20}
                      color="#FFD700"
                    />
                  ))}
                </View>
              )}
              {hasReviews && <Text style={styles.reviews}>({reviews} reviews)</Text>}
            </View>
          )}
          <Text style={styles.price}>{formatCurrency(product.price)}</Text>
          <Text style={styles.description}>{product.description}</Text>

          {product.specs.length > 0 && (
            <View style={styles.specSection}>
              <Text style={styles.sectionTitle}>Specifications</Text>
              {product.specs.map((spec, index) => (
                <View key={index} style={styles.specItem}>
                  <Ionicons name="checkmark-circle" size={20} color="#00C853" />
                  <Text style={styles.specText}>{spec}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Add to Cart Button */}
      <View style={styles.footer}>
        <Pressable style={styles.addToCartButton} onPress={handleAddToCart}>
          <Ionicons name="cart" size={24} color="#000000" />
          <Text style={styles.addToCartText}>Add to Cart</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  headerWishlist: {
    position: 'relative',
    top: 0,
    right: 0,
    width: 44,
    height: 44,
  },
  errorText: {
    fontSize: 18,
    color: '#FF0000',
    textAlign: 'center',
    marginTop: 20,
  },
  productInfo: {
    padding: 20,
  },
  productName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  stars: {
    flexDirection: 'row',
    marginRight: 8,
  },
  reviews: {
    color: '#999999',
    fontSize: 14,
  },
  price: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: '#CCCCCC',
    lineHeight: 24,
    marginBottom: 24,
  },
  specSection: {
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  specItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  specText: {
    fontSize: 16,
    color: '#CCCCCC',
    marginLeft: 12,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#1A1A1A',
    backgroundColor: '#000000',
  },
  addToCartButton: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
  },
  addToCartText: {
    color: '#000000',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
  },
});
