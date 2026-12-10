import { Image, type ImageProps } from 'expo-image';
import { getOptimizedImageUri, type ImageSize } from '../utils/imageSource';

const PLACEHOLDER = {
  uri: `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><path fill="#E5E7EB" d="M0 0h1v1H0z"/></svg>'
  )}`,
};

type RemoteImageProps = Omit<
  ImageProps,
  'source' | 'cachePolicy' | 'placeholder' | 'placeholderContentFit' | 'transition' | 'recyclingKey'
> & {
  uri: string;
  size?: ImageSize;
};

export function RemoteImage({
  uri,
  size = 'card',
  contentFit = 'cover',
  ...props
}: RemoteImageProps) {
  const optimizedUri = getOptimizedImageUri(uri, size);

  return (
    <Image
      {...props}
      source={{ uri: optimizedUri }}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      placeholder={PLACEHOLDER}
      placeholderContentFit={contentFit}
      recyclingKey={optimizedUri}
      transition={{ duration: 150, skipOnCacheHit: 'all' }}
    />
  );
}
