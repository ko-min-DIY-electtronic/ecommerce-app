import { storefrontOrigin } from '../utils/storefrontConfig';
import { getStorefrontReturnRoute } from '../utils/storefrontPayment';

export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return getStorefrontReturnRoute(path, storefrontOrigin);
}
