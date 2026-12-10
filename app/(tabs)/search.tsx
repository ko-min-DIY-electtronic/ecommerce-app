import { PRODUCTS, type Product } from '../../data/products';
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
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.container}>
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
        contentContainerStyle={styles.productListContent}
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
    flex: 1,
  },
  productListContent: {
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
