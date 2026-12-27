import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  FlatList,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import handleGetBanners from '../../services/banners/getBanners';
import RemoteImage from '../../components/RemoteImage';
import colors from '../../constants/colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BANNER_WIDTH = SCREEN_WIDTH;

// --- Constants & Helper Data ---

const DUMMY_BANNER = {
  _id: 'dummy-banner',
  title: 'ကိုမင်း D.I.Y ပစ္စည်းများ',
  description: 'အကောင်းဆုံး ပစ္စည်းများကို ရှာဖွေဝယ်ယူပါ',
};

// --- Helper Functions ---

const resolveBannerImage = (banner) => {
  if (banner.useStockImage && banner.stockIds?.[0]?.images?.[0]?.url) {
    return banner.stockIds[0].images[0].url;
  }
  return banner.image?.url;
};

// --- Sub-components ---

const BannerItem = ({ banner }) => {
  // const handleBannerPress = useCallback(() => {
  //   if (banner.stockIds?.[0]?.productCode) {
  //     router.push(`/product/${banner.stockIds[0].productCode}`);
  //   }
  // }, [banner]);

  const handleBuyNow = useCallback(() => {
    if (banner._id && banner._id !== 'dummy-banner') {
      router.push(`/banner/${banner._id}`);
    }
  }, [banner._id]);

  const isDummy = banner._id === 'dummy-banner';
  const imageUrl = resolveBannerImage(banner);

  return (
    <Pressable
      style={styles.bannerWrapper}
      // onPress={handleBannerPress}
      disabled={isDummy}
    >
      <View style={styles.promotionalBanner}>
        <RemoteImage uri={imageUrl} style={styles.backgroundImage} />
        <View style={styles.overlay}>
          <View style={styles.bannerContent}>
            <View style={styles.bannerText}>
              <Text style={styles.bannerTitle}>
                {banner.title || 'ကိုမင်း D.I.Y ပစ္စည်းများ'}
              </Text>
              <Text style={styles.bannerSubtitle}>
                {banner.description || 'အကောင်းဆုံး ပစ္စည်းများကို ရှာဖွေဝယ်ယူပါ'}
              </Text>
              {!isDummy && (
                <Pressable style={styles.buyNowButton} onPress={handleBuyNow}>
                  <Text style={styles.buyNowText}>မြန်မြန်ဝယ်မယ်</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
};

// --- Main Component ---

const renderBanner = ({ item }) => <BannerItem banner={item} />;
const bannerKey = (item) => item._id;
const bannerLayout = (_, index) => ({
  length: BANNER_WIDTH, offset: BANNER_WIDTH * index, index,
});

export default function PromotionalBanner() {
  const [currentIndex, setCurrentIndex] = useState(0);

  const { data: banners, isLoading, error } = useQuery({
    queryKey: ['banners'],
    queryFn: async () => {
      const result = await handleGetBanners();
      if (result && result.success && result.data?.status === 'success') {
        return result.data.data.filter((b) => !b.softDeleted);
      }
      throw new Error(result?.error || 'Failed to fetch');
    },
    staleTime: 5 * 60 * 1000,
  });

  const displayBanners = useMemo(() => {
    if (error || !banners || banners.length === 0) return [DUMMY_BANNER];
    return banners;
  }, [banners, error]);

  const onScroll = useCallback((event) => {
    const slideSize = event.nativeEvent.layoutMeasurement.width;
    const offset = event.nativeEvent.contentOffset.x;
    const index = Math.round(offset / slideSize);
    setCurrentIndex(index);
  }, []);

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.white} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        horizontal
        pagingEnabled
        data={displayBanners}
        keyExtractor={bannerKey}
        renderItem={renderBanner}
        getItemLayout={bannerLayout}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        style={styles.scrollView}
      />

      {displayBanners.length > 1 && (
        <View style={styles.bannerDots}>
          {displayBanners.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                index === currentIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background.dark,
    paddingTop: 20,
  },
  loadingContainer: {
    height: 220,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flexGrow: 0,
  },
  bannerWrapper: {
    width: BANNER_WIDTH,
  },
  promotionalBanner: {
    height: 220,
    marginHorizontal: 10,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.background.darkOverlay,
    padding: 24,
    justifyContent: 'center',
  },
  bannerContent: {
    flex: 1,
    justifyContent: 'center',
  },
  bannerText: {
    maxWidth: '80%',
  },
  bannerTitle: {
    fontFamily: 'NotoSansMyanmar-Regular',
    color: colors.text.light,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    lineHeight: 28,
    // Add sharp shadow for better readability
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  bannerSubtitle: {
    fontFamily: 'NotoSansMyanmar-Regular',
    color: colors.text.light,
    fontSize: 14,
    marginBottom: 20,
    lineHeight: 22,
    opacity: 0.9,
  },
  buyNowButton: {
    backgroundColor: colors.white,
    width: 100,
    height: 38,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  buyNowText: {
    fontFamily: 'NotoSansMyanmar-Regular',
    color: colors.primary,
    fontSize: 10,
    fontWeight: 'bold',
    textShadowColor: colors.text.primary,
    textShadowOffset: { width: 0.2, height: 0.1 },
    textShadowRadius: 0.5,
  },
  bannerDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    marginBottom: 8,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    backgroundColor: colors.white,
    width: 20,
  },
  dotInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    width: 6,
  },
});
