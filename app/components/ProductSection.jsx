import React, { useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    ActivityIndicator,
    Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useCatalog } from '../../hooks/useCatalog';
import CatalogFooter from '../../components/CatalogFooter';
import ProductCard from './ProductCard';
import Button from './Button';
import colors from '../../constants/colors';

// --- Constants ---
const { width: SCREEN_WIDTH } = Dimensions.get('window');

const openProduct = (productCode) => {
    router.push({ pathname: '/product/[id]', params: { id: productCode } });
};

const productKey = (product) => String(product._id ?? product.productCode);

function renderProduct({ item }) {
    return (
        <View style={styles.productWrapper}>
            <ProductCard
                id={item.productCode}
                name={item.name}
                price={item.retailUnitPrice}
                image={item.images?.[0]?.url}
                stockQuantity={item.stockQuantity}
                onSale={item.onSale}
                isDiscounted={item.isDiscounted}
                discountPercentage={item.discountPercentage}
                tags={item.tags}
                onPress={openProduct}
            />
        </View>
    );
}

// --- Main Component ---

export default function ProductSection({
    title,
    source,
    onSeeAllPress,
    refreshTrigger,
    onLoadingChange
}) {
    const { products, isLoading, refetch, loadMore, footer } = useCatalog(source, { preview: true });

    // Notify parent of loading state changes
    useEffect(() => {
        if (onLoadingChange) {
            onLoadingChange(isLoading);
        }
    }, [isLoading, onLoadingChange]);

    // Handle manual refresh trigger
    useEffect(() => {
        if (refreshTrigger) {
            refetch();
        }
    }, [refreshTrigger, refetch]);

    // Hide empty sections after loading.
    if (!isLoading && !products?.length) return null;

    return (
        <View style={styles.section}>
            <View style={styles.header}>
                <Text style={styles.sectionTitle}>{title}</Text>
                {onSeeAllPress && (
                    <Button
                        title="ထပ်ကြည့်မယ်"
                        variant="outline"
                        size="medium"
                        onPress={onSeeAllPress}
                        borderColor={colors.text.primary}
                        textColor={colors.text.primary}
                    />
                )}
            </View>

            {isLoading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.loadingText}>ခနစောင့်ပါ...</Text>
                </View>
            ) : (
                <FlatList
                    horizontal
                    data={products}
                    onEndReached={loadMore}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={<CatalogFooter {...footer} />}
                    renderItem={renderProduct}
                    keyExtractor={productKey}
                    initialNumToRender={4}
                    maxToRenderPerBatch={4}
                    windowSize={3}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.productsScrollContainer}
                    style={styles.productsScrollView}
                    decelerationRate="fast"
                    snapToAlignment="start"
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    section: {
        paddingVertical: 24,
        backgroundColor: colors.background.primary,
    },
    header: {
        paddingHorizontal: 20,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 18,
        color: colors.text.primary,
        fontFamily: 'NotoSansMyanmar-Regular',
        flex: 1,
        // Faux bold effect for Myanmar font
        textShadowColor: 'rgba(0, 0, 0, 0.1)',
        textShadowOffset: { width: 0.2, height: 0.1 },
        textShadowRadius: 0.5,
    },
    productsScrollView: {
        flexGrow: 0,
    },
    productsScrollContainer: {
        paddingHorizontal: 20,
        gap: 16,
    },
    productWrapper: {
        width: 165,
    },
    loadingContainer: {
        width: SCREEN_WIDTH,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 40,
    },
    loadingText: {
        fontSize: 14,
        color: colors.text.muted,
        fontFamily: 'NotoSansMyanmar-Regular',
        marginLeft: 12,
    },
});
