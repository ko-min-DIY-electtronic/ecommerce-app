import { formatCurrency } from '../../utils/currency';
import { useEffect, useMemo, useState } from 'react';
import {
  View,
  TextInput,
  FlatList,
  Text,
  StyleSheet,
  Pressable,
  type ListRenderItem,
} from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RemoteImage } from '../../components/RemoteImage';

const PRODUCTS = [
  {
    id: 1,
    name: 'Premium Wireless Headphones',
    price: 299.99,
    image:
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80',
  },
  {
    id: 2,
    name: 'Modern Minimalist Watch',
    price: 199.99,
    image:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80',
  },
  {
    id: 3,
    name: 'Designer Sunglasses',
    price: 159.99,
    image:
      'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&q=80',
  },
  {
    id: 4,
    name: 'Smart Watch Pro',
    price: 249.99,
    image:
      'https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=800&q=80',
  },
  {
    id: 5,
    name: 'Wireless Bluetooth Speaker',
    price: 99.99,
    image:
      'https://images.unsplash.com/photo-1589001181560-a8df1800e501?q=80&w=1374&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
  },
  {
    id: 6,
    name: 'Wireless Earbuds',
    price: 79.99,
    image:
      'https://images.unsplash.com/photo-1606763106198-4ffc663c2419?q=80&w=1374&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
  },
];

type Product = (typeof PRODUCTS)[number];

const SEARCH_DELAY_MS = 250;
const productKey = (product: Product) => product.id.toString();

const renderProduct: ListRenderItem<Product> = ({ item }) => (
  <Link href={`/product/${item.id}`} asChild>
    <Pressable style={styles.productItem}>
      <RemoteImage
        uri={item.image}
        size="thumbnail"
        alt={item.name}
        style={styles.productImage}
      />
      <View style={styles.productInfo}>
        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.productPrice}>{formatCurrency(item.price)}</Text>
      </View>
    </Pressable>
  </Link>
);

function EmptySearchResults() {
  return <Text style={styles.emptyText}>No products found</Text>;
}

export default function Search() {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearchPending = normalizedQuery !== debouncedQuery;

  useEffect(() => {
    if (!normalizedQuery || !isSearchPending) return;

    const timer = setTimeout(() => setDebouncedQuery(normalizedQuery), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [normalizedQuery, isSearchPending]);

  const filteredProducts = useMemo(() => {
    if (!debouncedQuery) return PRODUCTS;
    return PRODUCTS.filter((product) =>
      product.name.toLowerCase().includes(debouncedQuery)
    );
  }, [debouncedQuery]);

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) setDebouncedQuery('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.searchContainer}>
        <Ionicons
          name="search"
          size={20}
          color="#666666"
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search products..."
          value={searchQuery}
          onChangeText={handleSearchChange}
          onSubmitEditing={() => setDebouncedQuery(normalizedQuery)}
          returnKeyType="search"
          placeholderTextColor="#666666"
        />
      </View>

      <FlatList
        data={filteredProducts}
        keyExtractor={productKey}
        renderItem={renderProduct}
        ListEmptyComponent={isSearchPending ? undefined : EmptySearchResults}
        style={styles.productList}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#1A1A1A',
    margin: 16,
    borderRadius: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 20,
    color: '#FFFFFF',
  },

  productList: {
    padding: 16,
  },
  emptyText: {
    color: '#999999',
    textAlign: 'center',
    paddingVertical: 32,
  },
  productItem: {
    flexDirection: 'row',
    marginBottom: 16,
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    overflow: 'hidden',
  },
  productImage: {
    width: 100,
    height: 100,
  },
  productInfo: {
    flex: 1,
    padding: 16,
  },
  productName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  productPrice: {
    fontSize: 14,
    color: '#999999',
  },
});
