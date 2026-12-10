import { formatCurrency } from '../../utils/currency';
import { Link, router, useLocalSearchParams } from 'expo-router';
import ShoppingCart from '../../assets/images/bag.png';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Pressable,
  ViewStyle,
  TextStyle,
  ImageStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RemoteImage } from '../../components/RemoteImage';
import { WishlistButton } from '../../components/WishlistButton';
import { CATEGORIES, getProductsByCategory } from '../../data/products';
import { useCartStore } from '../../store/cartStore';

export default function Collection() {
  const { category } = useLocalSearchParams<{
    category: string;
  }>();
  const products = getProductsByCategory(category);
  const title = CATEGORIES.find((item) => item.slug === category)?.name ?? 'Collection';
  const addItem = useCartStore((state) => state.addItem);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Link href=".." asChild>
          <Pressable style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </Pressable>
        </Link>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={styles.placeholder} />
      </View>

      <FlatList
        data={products}
        numColumns={2}
        keyExtractor={(item) => item.id.toString()}
        style={styles.list}
        contentContainerStyle={styles.productList}
        columnWrapperStyle={styles.productRow}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={7}
        ListEmptyComponent={<Text style={styles.emptyText}>No products found</Text>}
        renderItem={({ item: product }) => (
          <View style={styles.productCard as ViewStyle}>
            <Pressable
              style={styles.productCardContent as ViewStyle}
              onPress={() =>
                router.push({ pathname: '/product/[id]', params: { id: String(product.id) } })
              }
            >
              <View style={styles.productImageContainer as ViewStyle}>
                <RemoteImage
                  uri={product.image}
                  alt={product.name}
                  style={styles.productImage as ImageStyle}
                />
                <WishlistButton product={product} />
              </View>
              <View style={styles.productInfo as ViewStyle}>
                <Text style={styles.brandName as TextStyle}>
                  {product.brand}
                </Text>
                <Text style={styles.productName as TextStyle} numberOfLines={2}>
                  {product.name}
                </Text>
                <Text style={styles.productPrice as TextStyle}>
                  {formatCurrency(product.price)}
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
                router.push('/cart');
              }}
              android_ripple={{ color: '#ddd' }} // Set ripple color for Android
            >
              <Image source={ShoppingCart} style={{ width: 20, height: 20 }} />
              <Text style={styles.addButtonText as TextStyle}>Add</Text>
            </Pressable>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  backButton: {
    padding: 0,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  placeholder: {
    width: 40,
  },
  list: {
    flex: 1,
  },
  productList: {
    paddingTop: 10,
    paddingBottom: 16,
  },
  productRow: {
    gap: 10,
    marginBottom: 10,
  },
  emptyText: {
    color: '#999999',
    textAlign: 'center',
    paddingVertical: 32,
  },
  productCard: {
    width: '48%',
    height: 380,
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
  },
});
