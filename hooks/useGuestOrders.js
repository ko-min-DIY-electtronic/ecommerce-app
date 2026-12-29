import { useCallback, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useCartStore } from '../store/cartStore';

export function useGuestSession() {
  return useCartStore(state => state.ready && state.owner === null ? state.session : null);
}

// Each screen is keyed by session (and receipt ID for details). No persistent query cache.
export function useGuestQuery(load, back) {
  const active = useRef(null);
  const [query, setQuery] = useState({ isPending: true, isLoading: true });
  const refetch = useCallback(async () => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setQuery(old => old.data ? { data: old.data, isRefetching: true } : { isPending: true, isLoading: true });
    try {
      const data = await load(signal, rows => {
        // A partial batch during refresh must not truncate a scrolled list.
        if (!signal.aborted) setQuery(old => old.data?.length >= rows.length
          ? old : { data: rows, isRefetching: true });
      });
      if (!signal.aborted) setQuery({ data, isError: !data });
    } catch (error) {
      if (!signal.aborted) setQuery({ isError: true, unavailable: error?.response?.status === 404 });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, [load]);

  useFocusEffect(useCallback(() => {
    refetch();
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => {
      subscription.remove();
      active.current?.abort();
      active.current = null;
    };
  }, [back, refetch]));
  return { isRefetching: false, ...query, refetch };
}
