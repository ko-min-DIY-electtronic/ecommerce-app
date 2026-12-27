import 'react-native-url-polyfill/auto';
import { resolveStorefrontOrigin } from './storefrontPayment';

export const storefrontOrigin = resolveStorefrontOrigin(
  process.env.EXPO_PUBLIC_STOREFRONT_URL,
  __DEV__,
);
