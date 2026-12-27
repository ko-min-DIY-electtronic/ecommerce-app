import {
  FlatList,
  StyleSheet,
  RefreshControl,
  StatusBar,
  View,
  ActivityIndicator,
  Text,
} from 'react-native';
import { useState, useCallback, useMemo, memo } from 'react';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import PageHeader from '../components/PageHeader';
import SearchBar from '../components/SearchBar';
import PromotionalBanner from '../components/PromotionalBanner';
import CategoriesSection from '../components/CategoriesSection';
import ProductSection from '../components/ProductSection';
import handleGetTags from '../../services/products/getTags';
import handleGetProductsByTag from '../../services/products/getProductsByTag';
import handleGetDiscountedProducts from '../../services/products/getDiscountedProducts';
import colors from '../../constants/colors';
import getSectionTitle from '../../utils/getSectionTitle';

// --- Constants ---
const NAVBAR_HEIGHT = 80;
const TABBAR_FIXED_HEIGHT = 60;
const HOME_KEYS = new Set([
  'product-tags', 'banners', 'all-categories', 'products-discounted', 'products-by-tag',
]);

const HomeHeader = memo(function HomeHeader() {
  return (
    <>
      <SearchBar
        onPress={() => router.push('/search')}
        placeholder="အမျိုးအစားတွေ ရှာမယ်"
        hintText="မိမိရှာလိုတဲ့ ပစ္စည်း အမျိုးအစားရဲ့ နာမည် (သို့) စကားလုံး အချို့ကို ရိုက်ပြီးရှာနိုင်ပါတယ်"
        showHint={true}
      />
      <PromotionalBanner />
      <CategoriesSection />
    </>
  );
});

const HomeSection = memo(function HomeSection({ tag }) {
  const discount = tag === 'discount';
  return (
    <ProductSection
      title={getSectionTitle(tag)}
      queryKey={discount ? ['products-discounted'] : ['products-by-tag', tag]}
      fetchDataFn={discount ? handleGetDiscountedProducts : () => handleGetProductsByTag(tag)}
      onSeeAllPress={() => router.push({ pathname: '/section/[tag]', params: { tag } })}
    />
  );
});

const renderSection = ({ item }) => <HomeSection tag={item} />;
const sectionKey = (tag) => tag;

export default function Home() {
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const { data: tagsData } = useQuery({
    queryKey: ['product-tags'],
    queryFn: handleGetTags,
    staleTime: 5 * 60 * 1000,
  });

  const sections = useMemo(
    () => [...new Set(['discount', ...(tagsData?.data || [])])],
    [tagsData],
  );

  // Refresh mounted rows now and mark offscreen rows stale for their next mount.
  const onRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await client.invalidateQueries({
        predicate: ({ queryKey }) => HOME_KEYS.has(queryKey[0]),
        refetchType: 'active',
      });
    } finally {
      setRefreshing(false);
    }
  }, [client, refreshing]);

  const bottomPadding = TABBAR_FIXED_HEIGHT + insets.bottom + 16;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Sticky Top Header */}
      <PageHeader title="ကိုမင်း D.I.Y ပစ္စည်းများ" sticky={true} />

      {/* Loading Animation Overlay */}
      {refreshing && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>ခနစောင့်ပေးပါ...</Text>
          </View>
        </View>
      )}

      <FlatList
        data={sections}
        keyExtractor={sectionKey}
        renderItem={renderSection}
        ListHeaderComponent={HomeHeader}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: bottomPadding,
            paddingTop: NAVBAR_HEIGHT, // Reserve space for sticky navbar
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    zIndex: 2000,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingBox: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.text.primary,
    fontFamily: 'NotoSansMyanmar-Regular',
  },
});
