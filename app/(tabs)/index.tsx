import {
  FlatList,
  View,
  Text,
  Image,
  StyleSheet,
  Pressable,
  ViewStyle,
  TextStyle,
  ImageStyle,
} from 'react-native';
import ShoppingCart from '../../assets/images/bag.png';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RemoteImage } from '../../components/RemoteImage';
import { useCartStore } from '../../store/cartStore';
import { useWishlistStore } from '../../store/wishlistStore';
import { createGridRows, type GridRow } from '../../utils/gridRows';

const CATEGORIES = [
  {
    id: 1,
    name: 'Electronics',
    slug: 'electronics',
    image:
      'https://images.unsplash.com/photo-1541625602330-2277a4c46182?w=800&q=80',
  },
  {
    id: 2,
    name: 'Fashion',
    slug: 'fashion',
    image:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80',
  },
  {
    id: 3,
    name: 'Beauty',
    slug: 'beauty',
    image:
      'https://images.unsplash.com/photo-1469504512102-900f29606341?w=800&q=80',
  },
];

const FEATURED_PRODUCTS = [
  {
    id: 1,
    name: 'Premium Wireless Headphones',
    brand: 'SoundTech',
    price: 299.99,
    image:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
  },
  {
    id: 2,
    name: 'Modern Minimalist Watch',
    brand: 'TimeStyle',
    price: 199.99,
    image:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80',
  },
  {
    id: 3,
    name: 'Designer Sunglasses',
    brand: 'VisionStyle',
    price: 159.99,
    image:
      'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=80',
  },
];

type Category = (typeof CATEGORIES)[number];
type FeaturedProduct = (typeof FEATURED_PRODUCTS)[number];
type HomeRow = (
  | ({ type: 'category' } & GridRow<Category>)
  | ({ type: 'product' } & GridRow<FeaturedProduct>)
) & { sectionTitle?: string };

const HOME_ROWS: HomeRow[] = [
  ...createGridRows(CATEGORIES, true).map((row, index) => ({
    ...row,
    type: 'category' as const,
    sectionTitle: index === 0 ? 'Collections' : undefined,
  })),
  ...createGridRows(FEATURED_PRODUCTS).map((row, index) => ({
    ...row,
    type: 'product' as const,
    sectionTitle: index === 0 ? 'Featured Products' : undefined,
  })),
];

export default function Home() {
  const addItem = useCartStore((state) => state.addItem);
  const { items: wishlistItems, addItem: toggleWishlist, isInWishlist } = useWishlistStore();

  const handleShopNow = (slug: string) => {
    router.push(`/collection/${slug}`);
  };

  const handleProductPress = (productId: number) => {
    router.push(`/product/${productId}`);
  };

  const renderCategory = (category: Category, fullWidth: boolean) => (
    <Pressable
      style={[
        styles.categoryCard as ViewStyle,
        fullWidth && (styles.categoryCardLarge as ViewStyle),
        !fullWidth && (styles.categoryCardSmall as ViewStyle),
      ]}
    >
      <RemoteImage
        uri={category.image}
        size={fullWidth ? 'banner' : 'card'}
        alt={category.name}
        style={styles.categoryImage as ImageStyle}
      />
      <View style={styles.categoryOverlay as ViewStyle}>
        <Text style={styles.categoryName as TextStyle}>
          {category.name}
        </Text>
        <Pressable
          style={styles.shopNowButton as ViewStyle}
          onPress={() => handleShopNow(category.slug)}
        >
          <Text style={styles.shopNowText as TextStyle}>
            Shop Now
          </Text>
        </Pressable>
      </View>
    </Pressable>
  );

  const renderProduct = (product: FeaturedProduct) => (
    <View style={styles.productCard as ViewStyle}>
      <Pressable
        style={styles.productCardContent as ViewStyle}
        onPress={() => handleProductPress(product.id)}
      >
        <View style={styles.productImageContainer as ViewStyle}>
          <RemoteImage
            uri={product.image}
            alt={product.name}
            style={styles.productImage as ImageStyle}
          />
          <Pressable
            style={[
              styles.wishlistButton as ViewStyle,
              isInWishlist(product.id) &&
                (styles.wishlistButtonActive as ViewStyle),
            ]}
            onPress={(e) => {
              e.stopPropagation();
              toggleWishlist(product);
            }}
          >
            <Ionicons
              name={
                isInWishlist(product.id) ? 'heart' : 'heart-outline'
              }
              size={20}
              color={isInWishlist(product.id) ? '#FF3B30' : '#000000'}
            />
          </Pressable>
        </View>
        <View style={styles.productInfo as ViewStyle}>
          <Text style={styles.brandName as TextStyle}>
            {product.brand}
          </Text>
          <Text
            style={styles.productName as TextStyle}
            numberOfLines={2}
          >
            {product.name}
          </Text>
          <Text style={styles.productPrice as TextStyle}>
            {product.price.toLocaleString()} MMK
          </Text>
        </View>
      </Pressable>
      <Pressable
        style={({ pressed }) => [
          styles.addButton as ViewStyle,
          { opacity: pressed ? 0.7 : 1 }, // Change opacity when pressed for feedback
        ]}
        onPress={(e) => {
          e.stopPropagation();
          addItem(product);
        }}
        android_ripple={{ color: '#ddd' }} // Set ripple color for Android
      >
        <Image
          source={ShoppingCart}
          style={{ width: 20, height: 20 }}
        />
        <Text style={styles.addButtonText as TextStyle}>Add</Text>
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView style={styles.container as ViewStyle}>
      <FlatList
        data={HOME_ROWS}
        keyExtractor={(item) => `${item.type}:${item.key}`}
        extraData={wishlistItems}
        style={styles.feed as ViewStyle}
        contentContainerStyle={styles.feedContent}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
        ListHeaderComponent={
          <View style={styles.heroBanner as ViewStyle}>
            <RemoteImage
              uri="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80"
              size="banner"
              alt="Summer collection promotion"
              style={styles.heroImage as ImageStyle}
            />
            <View style={styles.heroContent as ViewStyle}>
              <Text style={styles.heroTitle as TextStyle}>Summer Collection</Text>
              <Text style={styles.heroSubtitle as TextStyle}>Up to 50% off</Text>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.feedRowContainer}>
            {item.sectionTitle && (
              <Text style={styles.sectionTitle as TextStyle}>{item.sectionTitle}</Text>
            )}
            <View style={styles.feedRow}>
              {item.type === 'category' ? (
                <>
                  {renderCategory(item.first, item.fullWidth)}
                  {item.second && renderCategory(item.second, false)}
                </>
              ) : (
                <>
                  {renderProduct(item.first)}
                  {item.second && renderProduct(item.second)}
                </>
              )}
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  } as ViewStyle,
  feed: {
    flex: 1,
  } as ViewStyle,
  heroBanner: {
    height: 300,
    position: 'relative',
  } as ViewStyle,
  heroImage: {
    width: '100%',
    height: '100%',
  } as ImageStyle,
  heroContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
  } as ViewStyle,
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: 'bold',
  } as TextStyle,
  heroSubtitle: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 8,
  } as TextStyle,
  feedContent: {
    paddingBottom: 110,
  },
  feedRowContainer: {
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  feedRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sectionTitle: {
    marginTop: 20,
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#FFFFFF',
  } as TextStyle,
  categoryCard: {
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
  } as ViewStyle,
  categoryCardLarge: {
    width: '100%',
    aspectRatio: 2,
  } as ViewStyle,
  categoryCardSmall: {
    width: '48%',
    aspectRatio: 1,
  } as ViewStyle,
  categoryImage: {
    width: '100%',
    height: '100%',
  } as ImageStyle,
  categoryOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
  } as ViewStyle,
  categoryName: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  } as TextStyle,
  shopNowButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  } as ViewStyle,
  shopNowText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '600',
  } as TextStyle,
  productCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
  } as ViewStyle,
  productCardContent: {
    flex: 1,
  } as ViewStyle,
  productImageContainer: {
    position: 'relative',
    aspectRatio: 1,
  } as ViewStyle,
  productImage: {
    width: '100%',
    height: '100%',
  } as ImageStyle,
  wishlistButton: {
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
  } as ViewStyle,
  wishlistButtonActive: {
    backgroundColor: '#FFF0F0',
  } as ViewStyle,
  productInfo: {
    padding: 12,
  } as ViewStyle,
  brandName: {
    fontSize: 14,
    color: 'red',
    marginBottom: 10,
  } as TextStyle,
  productName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000000',
    marginBottom: 8,
    height: 44,
  } as TextStyle,
  productPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: 12,
    textAlign: 'center',
  } as TextStyle,
  addButton: {
    marginLeft: 12,
    marginRight: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: 'gray',
    borderWidth: 1,
    borderStyle: 'solid',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 30,
  } as ViewStyle,
  addButtonText: {
    fontSize: 14,
    marginLeft: 4,
    fontWeight: '600',
    color: '#000000',
  } as TextStyle,
});
