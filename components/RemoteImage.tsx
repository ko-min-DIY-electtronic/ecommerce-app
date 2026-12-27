import { memo, useState } from 'react';
import { Image, type ImageProps } from 'expo-image';

const fallback = require('../assets/images/komin.jpg');
const placeholder = { backgroundColor: '#EEEEEE' };

type Props = Pick<ImageProps, 'style' | 'contentFit' | 'accessibilityLabel'> & {
  uri?: string | null;
};

function CatalogImage({ uri, style, contentFit = 'cover', accessibilityLabel }: Props) {
  const [failed, setFailed] = useState(false);
  const remote = uri && !failed;

  return (
    <Image
      source={remote ? uri : fallback}
      accessibilityLabel={accessibilityLabel}
      style={[placeholder, style]}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      allowDownscaling
      recyclingKey={uri}
      onError={remote ? () => setFailed(true) : undefined}
    />
  );
}

// A recycled list cell must not carry a failed request over to its next item.
// Keep the exact storage URL (including signed query parameters) as the cache key.
export default memo(function RemoteImage(props: Props) {
  const uri = props.uri?.trim() || null;
  return <CatalogImage key={uri} {...props} uri={uri} />;
});
