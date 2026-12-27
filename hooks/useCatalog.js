import { useCallback, useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import getAllCategory from '../services/products/getAllCategory';
import getByCategory from '../services/products/getByCategory';
import getByTag from '../services/products/getByTag';
import getNewArrivals from '../services/products/getNewArrivalsProducts';
import getStocks from '../services/products/getStocks';
import { collectProducts, PAGE_SIZE, readPage } from '../utils/catalogPages.mjs';
import { SEARCH_FRESH_MS } from '../utils/searchTiming.mjs';

const MINUTE = 60_000;

export function useCategories() {
  return useQuery({
    queryKey: ['all-categories'],
    staleTime: 10 * MINUTE,
    queryFn: async () => {
      const result = await getAllCategory();
      const items = result.data?.data?.items;
      if (!result.success || !Array.isArray(items)) {
        throw new Error(result.error || 'Failed to load categories');
      }
      // Cache all categories, never the ten-item Home preview or its stock ID arrays.
      return items.map(({ _id, category, totalStockItems }) => ({
        id: _id ?? category,
        name: category,
        itemCount: totalStockItems,
      }));
    },
  });
}

async function fetchCatalogPage({ queryKey, pageParam, signal }) {
  const [, kind, value, category] = queryKey;
  const options = { page: pageParam, limit: PAGE_SIZE, signal };
  if (kind === 'search') {
    const result = await getStocks({ name: value, category }, options);
    return readPage(result, pageParam);
  }

  let result;
  if (kind === 'tag') result = await getByTag(value, options);
  else if (kind === 'category') result = await getByCategory(value, options);
  else if (kind === 'arrivals') result = await getNewArrivals(options);
  else throw new Error('Unknown catalog source');

  if (!result.success) throw new Error(result.error || 'Failed to load products');
  return readPage(result.data, pageParam);
}

// The Home row and its full section share server pages, but not scroll or filter state.
export function useCatalog(source, { filter = '', preview = false, enabled = true } = {}) {
  const [kind, value, category] = source;
  const term = filter.trim().toLowerCase();
  const [limit, setLimit] = useState(PAGE_SIZE);
  useEffect(() => setLimit(PAGE_SIZE), [kind, value, category, term]);

  const {
    data: cachedData, hasNextPage, fetchNextPage, isFetching, isLoading,
    isFetchingNextPage, isFetchNextPageError, error, refetch,
  } = useInfiniteQuery({
    queryKey: ['catalog', ...source],
    queryFn: fetchCatalogPage,
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage,
    staleTime: kind === 'search' ? SEARCH_FRESH_MS : 5 * MINUTE,
    enabled,
  });

  // Expired search results must not mask the loading or retry state. Keep
  // already loaded rows visible when only the next page is pending or failed.
  const refreshing = kind === 'search' && isFetching && !isFetchingNextPage;
  const failedRefresh = kind === 'search' && error && !isFetchNextPageError;
  const data = refreshing || failedRefresh ? undefined : cachedData;
  const matches = useMemo(() => collectProducts(data?.pages ?? [], term), [data, term]);
  const visible = preview ? Math.min(limit, 50) : limit;
  const products = useMemo(() => matches.slice(0, visible), [matches, visible]);
  const more = (!preview || visible < 50) && (matches.length > visible || hasNextPage);

  const loadMore = useCallback(() => {
    if (!more || isFetching || isFetchNextPageError) return;
    if (term && matches.length < visible) return;
    setLimit(visible + PAGE_SIZE);
    if (matches.length <= visible) fetchNextPage({ cancelRefetch: false });
  }, [more, isFetching, isFetchNextPageError, matches.length, visible, fetchNextPage, term]);

  // Category/tag filters match names AND product codes locally. Keep looking
  // past the first server page if there are too few matches to fill the list.
  const scanning = Boolean(term && hasNextPage && matches.length < visible && !error);
  useEffect(() => {
    if (!scanning || isFetching) return;
    const timer = setTimeout(() => fetchNextPage({ cancelRefetch: false }), 250);
    return () => clearTimeout(timer);
  }, [scanning, isFetching, fetchNextPage, term, data]);

  return {
    products,
    total: term ? (hasNextPage ? null : matches.length)
      : (data?.pages[0]?.total ?? matches.length),
    isLoading: isLoading || refreshing,
    error: !data ? error?.message : null,
    refetch,
    loadMore,
    footer: {
      loading: isFetchingNextPage || scanning,
      retry: isFetchNextPageError ? () => fetchNextPage({ cancelRefetch: false }) : null,
    },
  };
}
