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
import { useQuery } from '@tanstack/react-query';
import ProductCard from './ProductCard';
import Button from './Button';
import colors from '../../constants/colors';

// --- Constants ---
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DISPLAY_LIMIT = 50;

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
    queryKey,
    fetchDataFn,
    onSeeAllPress,
    refreshTrigger,
    onLoadingChange
}) {
    // Use TanStack Query for products fetching
    const {
        data: products,
        isLoading,
        refetch,
    } = useQuery({
        queryKey,
        queryFn: async () => {
            const result = await fetchDataFn();
            if (result && result.success && result.data?.data) {
                return result.data.data.slice(0, DISPLAY_LIMIT);
            }
            throw new Error(result?.error || `Failed to fetch ${queryKey.join('-')}`);
        },
        staleTime: 5 * 60 * 1000, // 5 minutes
    });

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

            {isLoading && !products ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={styles.loadingText}>ခနစောင့်ပါ...</Text>
                </View>
            ) : (
                <FlatList
                    horizontal
                    data={products}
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
