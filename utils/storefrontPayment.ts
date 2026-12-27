const localDevelopmentHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const appSchemes = new Set(['komin-diy:', 'komin-diy-store:']);
const redirectFields = ['appid', 'merch_code', 'nonce_str', 'prepay_id', 'timestamp', 'sign'];

export function parseUrl(value: unknown): URL | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.username || url.password ? null : url;
  } catch {
    return null;
  }
}

export function resolveStorefrontOrigin(value: unknown, development: boolean): string | null {
  const url = parseUrl(value);
  if (!url || url.pathname !== '/' || url.search || url.hash) return null;
  if (url.protocol === 'https:'
    || (development && url.protocol === 'http:' && localDevelopmentHosts.has(url.hostname))) {
    return url.origin;
  }
  return null;
}

export function getStorefrontReturnRoute(path: string, origin: string | null): string {
  if (!origin) return path;
  const url = parseUrl(path);
  const relativePath = path.split(/[?#]/, 1)[0];
  const isPaymentCallback = url && appSchemes.has(url.protocol)
    && ((url.hostname === 'payment_result' && (url.pathname === '' || url.pathname === '/'))
      || (!url.hostname && url.pathname === '/payment_result'));
  const isStorefrontReturn = url?.origin === origin
    && (url.pathname === '/kpay-success' || url.pathname === '/payment_result');
  if (isPaymentCallback || isStorefrontReturn || relativePath === '/payment_result'
    || relativePath === 'payment_result' || relativePath === '/kpay-success') {
    return '/web-store?paymentReturn=1';
  }
  return path;
}

export function getKbzpayUrl(value: unknown): string | null {
  const url = parseUrl(value);
  if (!url) return null;
  if (url.origin === 'https://static.kbzpay.com' && url.pathname.startsWith('/pgw/pwa/')) {
    return url.href;
  }
  if (url.origin === 'https://komindiystore.com' && url.pathname === '/kpay-redirect'
    && !url.hash && url.search.slice(1).split('&').length === redirectFields.length
    && redirectFields.every((field) => url.searchParams.get(field)?.trim())) {
    return url.href;
  }
  return null;
}

export function readKbzpayMessage(source: string, origin: string, data: string): string | null {
  if (parseUrl(source)?.origin !== origin) return null;
  try {
    const message = JSON.parse(data);
    return message?.type === 'komin:open-kbzpay' ? getKbzpayUrl(message.url) : null;
  } catch {
    return null;
  }
}

export function checkoutRedirectUrl(data: Record<string, unknown>): string | null {
  const params = redirectFields.map(field => {
    const value = data[field];
    if (typeof value !== 'string' || !value.trim()) return null;
    return field + '=' + encodeURIComponent(value);
  });
  if (params.includes(null)) return null;
  return getKbzpayUrl('https://komindiystore.com/kpay-redirect?' + params.join('&'));
}
