import { memo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import ProductCard from '../app/components/ProductCard';
import CatalogFooter from './CatalogFooter';

const productKey = item => String(item._id ?? item.productCode);

// Use ProductCard's existing route handler instead of creating an onPress per row.
function renderProduct({ item }) {
  return (
    <View style={styles.item}>
      <ProductCard
        id={item.productCode || item._id}
        name={item.name}
        price={item.retailUnitPrice}
        image={item.images?.[0]?.url}
        stockQuantity={item.stockQuantity}
        onSale={item.onSale}
        isDiscounted={item.isDiscounted}
        discountPercentage={item.discountPercentage}
        tags={item.tags}
      />
    </View>
  );
}

function SearchProductGrid({ products, loadMore, loading, retry, paddingBottom = 16 }) {
  return (
    <FlatList
      data={products}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={<CatalogFooter loading={loading} retry={retry} />}
      renderItem={renderProduct}
      keyExtractor={productKey}
      numColumns={2}
      contentContainerStyle={[styles.list, { paddingBottom }]}
      columnWrapperStyle={styles.row}
      showsVerticalScrollIndicator={false}
    />
  );
}

export default memo(SearchProductGrid);

const styles = StyleSheet.create({
  list: { padding: 16 },
  row: { justifyContent: 'space-between' },
  item: { width: '48%', marginBottom: 16 },
});
