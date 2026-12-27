export const validCode = code => typeof code === 'string' && !!code.trim() && !['.', '..'].includes(code);
export const productKey = code => ['product-detail', code];

export function readStock(result, code) {
  if (!result?.success) {
    const kind = result?.status === 404 ? 'missing' : result?.status ? 'server' : 'network';
    throw Object.assign(new Error('Stock lookup failed'), { kind });
  }
  const body = result.data?.data;
  const product = body?.data ?? body;
  if (!validCode(code) || body?.success === false || !validCode(product?._id) ||
      product.productCode !== code || typeof product.name !== 'string' || !product.name.trim() ||
      !Number.isFinite(product.retailUnitPrice) || product.retailUnitPrice < 0 ||
      !Number.isSafeInteger(product.stockQuantity) || product.stockQuantity < 0 ||
      typeof product.onSale !== 'boolean' || (product.wholeSale != null && !Array.isArray(product.wholeSale))) {
    throw Object.assign(new Error('Invalid product'), { kind: 'invalid' });
  }
  if (product.isDeleted) throw Object.assign(new Error('Product removed'), { kind: 'missing' });
  return product;
}

export function detailOptions(code, lookup) {
  return {
    queryKey: productKey(code),
    staleTime: 60_000,
    gcTime: 600_000,
    enabled: validCode(code),
    retry: (count, error) => count === 0 && error.kind === 'network',
    queryFn: async ({ signal }) => {
      if (!validCode(code)) throw new Error('Missing product code');
      return readStock(await lookup(code, { signal }), code);
    },
  };
}
