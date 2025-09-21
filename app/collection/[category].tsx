import React, { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Pressable,
  TextInput,
  ViewStyle,
  TextStyle,
  ImageStyle,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ProductCard from '../components/ProductCard';

const PRODUCTS_BY_CATEGORY = {
  capacitor: [
    {
      id: 1,
      name: 'Capacitor (1 uf)',
      price: 1000,
      image:
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
    },
    {
      id: 2,
      name: 'Capacitor (2 uf)',
      price: 20000,
      image:
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
    },
    {
      id: 3,
      name: 'Capacitor (2.5 uf)',
      price: 20000,
      image:
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
    },
    {
      id: 4,
      name: 'Capacitor (4 uf)',
      price: 20000,
      image:
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
    },
    {
      id: 5,
      name: 'Capacitor (10 uf)',
      price: 25000,
      image:
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
    },
    {
      id: 6,
      name: 'Capacitor (22 uf)',
      price: 30000,
      image:
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
    },
    {
      id: 7,
      name: 'Capacitor (47 uf)',
      price: 35000,
      image:
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
    },
    {
      id: 8,
      name: 'Capacitor (100 uf)',
      price: 40000,
      image:
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&q=80',
    },
  ],
  'diy-decoration-kits': [
    {
      id: 9,
      name: 'LED Strip Kit',
      price: 15000,
      image:
        'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80',
    },
    {
      id: 10,
      name: 'Arduino Starter Kit',
      price: 45000,
      image:
        'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80',
    },
  ],
  electronics: [
    {
      id: 11,
      name: 'Smart Sensors',
      price: 35000,
      image:
        'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80',
    },
    {
      id: 12,
      name: 'Motor Controller',
      price: 55000,
      image:
        'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80',
    },
  ],
};

const CATEGORY_TITLES = {
  capacitor: 'Capacitor များ',
  'diy-decoration-kits': 'D.I.Y အလှဆင် Kits များ',
  electronics: 'Electronics',
};

export default function Collection() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredProducts, setFilteredProducts] = useState<any[]>([]);

  const { category } = useLocalSearchParams<{
    category: keyof typeof PRODUCTS_BY_CATEGORY;
  }>();

  const products = PRODUCTS_BY_CATEGORY[category] || [];
  const title = CATEGORY_TITLES[category] || 'Collection';

  React.useEffect(() => {
    setFilteredProducts(products);
  }, [products]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (query.trim() === '') {
      setFilteredProducts(products);
    } else {
      const filtered = products.filter((product) =>
        product.name.toLowerCase().includes(query.toLowerCase())
      );
      setFilteredProducts(filtered);
    }
  };

  const handleProductPress = (productId: number) => {
    router.push(`/product/${productId}`);
  };

  const renderProduct = ({ item }: { item: (typeof products)[0] }) => (
    <View style={styles.productItem as ViewStyle}>
      <ProductCard
        id={item.id}
        name={item.name}
        price={item.price}
        image={item.image}
        onPress={handleProductPress}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container as ViewStyle}>
      {/* Header */}
      <View style={styles.header as ViewStyle}>
        <Pressable
          style={styles.backButton as ViewStyle}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#000000" />
        </Pressable>
        <Text style={styles.headerTitle as TextStyle}>{title}</Text>
        <Text style={styles.productCount as TextStyle}>
          ပစ္စည်း {filteredProducts.length} ခု
        </Text>
      </View>

      {/* Search Section */}
      <View style={styles.searchSection as ViewStyle}>
        <View style={styles.searchBar as ViewStyle}>
          <Ionicons name="search" size={20} color="#666666" />
          <TextInput
            style={styles.searchInput as TextStyle}
            placeholder={`${title} တွေ ရှာမယ်`}
            placeholderTextColor="#666666"
            value={searchQuery}
            onChangeText={handleSearch}
          />
        </View>
        <Text style={styles.searchHint as TextStyle}>
          * မိမိရှာလိုတဲ့ ပစ္စည်း အမျိုးအစားရဲ့ နာမည် (သို့) စကားလုံး အချို့ကို
          ရိုက်ပြီးရှာနိုင်ပါတယ်
        </Text>
      </View>

      {/* Products Grid */}
      <FlatList
        data={filteredProducts}
        renderItem={renderProduct}
        keyExtractor={(item) => item.id.toString()}
        numColumns={2}
        contentContainerStyle={styles.productsGrid as ViewStyle}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  } as ViewStyle,
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  } as ViewStyle,
  backButton: {
    padding: 4,
  } as ViewStyle,
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000000',
    flex: 1,
    textAlign: 'center',
  } as TextStyle,
  productCount: {
    fontSize: 14,
    color: '#666666',
    minWidth: 80,
    textAlign: 'right',
  } as TextStyle,
  searchSection: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  } as ViewStyle,
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 8,
  } as ViewStyle,
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: '#000000',
  } as TextStyle,
  searchHint: {
    color: '#999999',
    fontSize: 12,
    lineHeight: 16,
  } as TextStyle,
  productsGrid: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  } as ViewStyle,
  productItem: {
    flex: 1,
    marginHorizontal: 8,
    marginBottom: 16,
  } as ViewStyle,
});
