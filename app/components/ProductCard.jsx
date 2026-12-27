import { memo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import RemoteImage from '../../components/RemoteImage';
import { router } from 'expo-router';
import colors from '../../constants/colors';
import { getAvailabilityNotice } from '../../utils/productAvailability.mjs';

function ProductCard({
  id, name, price, image, onPress, isDiscounted, discountPercentage, tags,
  stockQuantity, onSale,
}) {
  const notice = getAvailabilityNotice(stockQuantity, onSale);
  const handlePress = () => {
    if (onPress) {
      onPress(id);
    } else {
      router.push(`/product/${id}`);
    }
  };

  const discountedPrice = isDiscounted && discountPercentage ? price - (price * (discountPercentage / 100)) : price;

  const priceText = 'MMK ' + discountedPrice.toLocaleString();
  const originalPriceText = isDiscounted && discountPercentage > 0 ? 'MMK ' + price.toLocaleString() : null;
  const cardLabel = [name, notice?.label, priceText, originalPriceText].filter(Boolean).join(', ');

  return (
    <View style={styles.productCard}>
      <TouchableOpacity
        style={styles.productCardContent}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={cardLabel}
      >
        <View style={styles.productImageContainer}>
          <RemoteImage uri={image} style={styles.productImage} />
          {notice && (
            <View style={styles.noticeOverlay} pointerEvents="none">
              <Text style={styles.noticeText} maxFontSizeMultiplier={1.3}>
                {notice.text}
              </Text>
            </View>
          )}
          {/* {isDiscounted && discountPercentage > 0 && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountText}>-{discountPercentage}%</Text>
            </View>
          )} */}
          {/* {tags && tags.length > 0 && (
            <View style={styles.tagsContainer}>
              {tags.slice(0, 2).map((tag, index) => (
                <View key={index} style={styles.tagBadge}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          )} */}
        </View>
        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={1}>
            {name}
          </Text>
          <View style={styles.priceContainer}>
            <Text style={styles.productPrice}>{priceText}</Text>
            {originalPriceText && (
              <Text style={styles.originalPrice}>{originalPriceText}</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
      <TouchableOpacity style={styles.viewButton} onPress={handlePress}>
        <Text style={styles.viewButtonText}>ကြည့်မယ်</Text>
      </TouchableOpacity>
    </View>
  );
}

export default memo(ProductCard);

const styles = StyleSheet.create({
  productCard: {

    backgroundColor: colors.background.secondary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  productCardContent: {
    flex: 1,
  },
  productImageContainer: {
    height: 150,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  noticeOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
  },
  noticeText: {
    color: '#BD1018',
    backgroundColor: 'rgba(255, 255, 255, 0.91)',
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
    lineHeight: 30,
    paddingVertical: 4,
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: colors.error.main,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  discountText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  tagsContainer: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  tagBadge: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: 10,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  productInfo: {
    padding: 12,
    paddingBottom: 4,
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginBottom: 8,
    lineHeight: 18,
  },
  priceContainer: {
    // Keep the original 42 dp price area including padding, expanding for large fonts.
    minHeight: 38,
    flexDirection: 'column',
  },
  productPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  originalPrice: {
    fontSize: 12,
    color: colors.text.muted,
    textDecorationLine: 'line-through',
    marginTop: 2,
  },
  viewButton: {
    backgroundColor: colors.primary,
    marginHorizontal: 10,
    marginBottom: 12,
    paddingVertical: 13,
    borderRadius: 50,
    alignItems: 'center',
  },
  viewButtonText: {
    color: colors.text.light,
    fontSize: 10,
    fontWeight: '700',
  },
});
