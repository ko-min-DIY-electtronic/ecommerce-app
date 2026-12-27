export const PAGE_SIZE = 20;

// Older servers ignore page and limit. A full response without metadata is final.
export function readPage(payload, page) {
  const items = payload?.data;
  if (payload?.success === false || !Array.isArray(items)) {
    throw new Error(payload?.message || 'Invalid catalog response');
  }
  const meta = payload.pagination;
  const matches = meta && Number(meta.page) === page;
  const more = matches && (meta.hasNextPage ?? page < meta.totalPages);
  return {
    items,
    nextPage: more && items.length > 0 ? page + 1 : undefined,
    total: matches ? meta.totalCount : undefined,
  };
}

export function collectProducts(pages, term = '') {
  const seen = new Set();
  const result = [];
  for (const page of pages) {
    for (const item of page.items) {
      const id = item._id ?? item.productCode;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (!term || item.name?.toLowerCase().includes(term)
        || String(item.productCode ?? '').toLowerCase().includes(term)) {
        result.push(item);
      }
    }
  }
  return result;
}
