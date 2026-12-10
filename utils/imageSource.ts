export const IMAGE_WIDTHS = {
  thumbnail: 320,
  card: 640,
  banner: 1280,
  detail: 960,
} as const;

export type ImageSize = keyof typeof IMAGE_WIDTHS;

/** Resize supported Unsplash URLs; leave other providers and local URIs intact. */
export function getOptimizedImageUri(uri: string, size: ImageSize): string {
  // String parsing also works with React Native's partial URL implementation.
  const match = /^(https:\/\/images\.unsplash\.com\/[^?#]+)(?:\?([^#]*))?(#.*)?$/i.exec(uri);
  if (!match) return uri;

  const replacedParameters = new Set(['w', 'q', 'auto', 'fit', 'dpr']);
  const parameters = (match[2] ?? '')
    .split('&')
    .filter(Boolean)
    .filter((parameter) => !replacedParameters.has(parameter.split('=')[0]));

  // Keep attribution parameters such as ixid and other existing metadata.
  parameters.push('auto=format', 'fit=max', 'q=75', `w=${IMAGE_WIDTHS[size]}`);
  parameters.sort();

  return `${match[1]}?${parameters.join('&')}${match[3] ?? ''}`;
}
