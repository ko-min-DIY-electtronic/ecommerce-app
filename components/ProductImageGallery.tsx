import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { RemoteImage } from './RemoteImage';

interface ProductImageGalleryProps {
  images: string[];
  productName: string;
}

const GALLERY_HEIGHT = 400;

export function ProductImageGallery({ images, productName }: ProductImageGalleryProps) {
  const [width, setWidth] = useState(0);
  const activeIndex = useRef(0);

  return (
    <View
      style={styles.container}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      {width > 0 && images.length > 0 && (
        <FlatList
          // Recreate page offsets after a resize, retaining the current image.
          key={width}
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(uri, index) => `${index}:${uri}`}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          initialScrollIndex={Math.min(activeIndex.current, images.length - 1)}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          onScroll={({ nativeEvent }) => {
            activeIndex.current = Math.max(
              0,
              Math.min(images.length - 1, Math.round(nativeEvent.contentOffset.x / width))
            );
          }}
          scrollEventThrottle={16}
          renderItem={({ item, index }) => (
            <RemoteImage
              uri={item}
              size="detail"
              alt={`${productName} — photo ${index + 1}`}
              style={{ width, height: GALLERY_HEIGHT }}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: GALLERY_HEIGHT,
    backgroundColor: '#E5E7EB',
  },
});
