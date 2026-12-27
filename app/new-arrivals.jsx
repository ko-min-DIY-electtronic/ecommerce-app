import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import ProductCard from './components/ProductCard';
import PageHeader from './components/PageHeader';
import SearchBar from './components/SearchBar';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useCatalog } from '../hooks/useCatalog';
import CatalogFooter from '../components/CatalogFooter';
import { Ionicons } from '@expo/vector-icons';

export default function NewArrivalsPage() {
  const insets = useSafeAreaInsets();
  const headerHeight = 56 + insets.top; // Approximate header height (padding + content + safe area)
  const [searchQuery, setSearchQuery] = useState('');
  const { products, total, isLoading: loading, error, loadMore, footer } =
    useCatalog(['arrivals'], { filter: searchQuery });

  const handleProductPress = (productId) => {
    router.push(`/product/${productId}`);
  };

  const renderProduct = ({ item }) => (
    <View style={styles.productItem}>
      <ProductCard
        id={item._id}
        name={item.name}
        price={item.retailUnitPrice}
        image={item.images?.[0]?.url}
        stockQuantity={item.stockQuantity}
        onSale={item.onSale}
        isDiscounted={item.isDiscounted}
        discountPercentage={item.discountPercentage}
        tags={item.tags}
        onPress={() => handleProductPress(item.productCode)}
      />
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <PageHeader title="အသစ်ရောက် ပစ္စည်းများ" />
        <View style={[styles.loadingContainer, { paddingTop: headerHeight }]}>
          <ActivityIndicator size="large" color="#333333" />
          <Text style={styles.loadingText}>Loading new arrivals...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <PageHeader title="အသစ်ရောက် ပစ္စည်းများ" />
        <View style={[styles.errorContainer, { paddingTop: headerHeight }]}>
          <Ionicons name="alert-circle-outline" size={48} color="#FF6B6B" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <PageHeader
        title="အသစ်ရောက် ပစ္စည်းများ"
        rightContent={total == null ? null : `ပစ္စည်း ${total} ခု`}
      />

      <View style={{ flex: 1, paddingTop: headerHeight }}>
        <SearchBar
          placeholder="အသစ်ရောက် ပစ္စည်းတွေရှာမယ်"
          value={searchQuery}
          onChangeText={setSearchQuery}
          hintText="* မိမိရှာလိုတဲ့ ပစ္စည်း အမျိုးအစားရဲ့ နာမည် (သို့) စကားလုံး အချို့ကို ရိုက်ပြီးရှာနိုင်ပါတယ်"
        />

        <FlatList
          data={products}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={<CatalogFooter {...footer} />}
          renderItem={renderProduct}
          keyExtractor={(item) => item._id.toString()}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.productsGrid}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  productsGrid: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  row: {
    justifyContent: 'space-between',
  },
  productItem: {
    width: '48%',
    marginBottom: 16,
  },
  placeholder: {
    width: 80,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666666',
    marginTop: 12,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#FF0000',
    textAlign: 'center',
  },
});
