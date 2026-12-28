import { useLayoutEffect, useRef, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { router } from 'expo-router';
import { useCartStore } from '../store/cartStore';
import { useCheckoutStore, hasPendingOrder } from '../store/checkoutStore';
import { useAuthStore } from '../store/authStore';
import { checkStock, refreshDelivery } from '../services/order/checkoutFlow';
import lookup from '../services/products/getProductById';
import { confirmReview } from '../utils/stockReview.mjs';
import { sameCart } from '../utils/liveAddition.mjs';

const cart = useCartStore.getState;
const checkout = useCheckoutStore.getState;

export function useStockReview(finalStep = false) {
  const [state, setState] = useState(null);
  const navigation = useNavigation();
  const request = useRef(null);
  const review = useRef(null);

  function cancel() {
    request.current?.abort();
    request.current = null;
    review.current = null;
    setState(null);
  }

  useLayoutEffect(() => {
    const off = navigation.addListener('blur', cancel);
    const unsubscribe = useCartStore.subscribe((next, old) => {
      if (next.session !== old.session) cancel();
    });
    return () => { off(); unsubscribe(); cancel(); };
  }, [navigation]);

  // Only an explicit final press can supply submit. Retry and consent can
  // recheck and update a cart, but can never trigger an order themselves.
  async function run({ submit, consent, onValidated } = {}) {
    if (request.current || !navigation.isFocused() || (consent && consent !== review.current)) return;
    if (hasPendingOrder()) {
      cancel();
      router.replace('/payment_result');
      return;
    }
    const snapshot = cart();
    const { owner, session, revision } = snapshot;
    if (!snapshot.ready || !snapshot.items.length || owner !== (useAuthStore.getState().user?._id ?? null)) return;
    const draft = checkout().checkoutData;
    const controller = new AbortController();
    const active = () => request.current === controller && navigation.isFocused() &&
      session === cart().session && owner === (useAuthStore.getState().user?._id ?? null);
    const current = () => active() && sameCart(cart(), snapshot) && !hasPendingOrder() &&
      (!finalStep || draft === checkout().checkoutData);
    request.current = controller;
    review.current = null;
    const progress = (done, total) => {
      if (active()) setState({ kind: 'checking', done, total });
    };
    progress(0, snapshot.items.length);
    const options = {
      current, signal: controller.signal, progress,
      onValidated: () => {
        if (active()) {
          setState(null);
          onValidated?.();
        }
      },
    };
    try {
      let result;
      if (consent) result = await confirmReview(consent, cart, lookup, options);
      else if (submit) result = await submit(options);
      else result = await checkStock(snapshot, options);
      if (!active()) return;
      if (result.kind === 'applied') {
        const appliedRevision = cart().revision;
        checkout().resetDelivery();
        if (result.empty) {
          setState(null);
          if (finalStep) router.replace('/(tabs)/cart');
          return;
        }
        if (finalStep) {
          setState({ kind: 'delivery' });
          const info = await refreshDelivery(owner, draft.addressInfo);
          if (!active()) return;
          setState(null);
          if (hasPendingOrder()) return router.replace('/payment_result');
          if (appliedRevision !== cart().revision) return router.replace('/(tabs)/cart');
          if (info) checkout().setAddressInfo(info);
          router.replace(info ? '/checkout-step2' : '/checkout-step1');
          return;
        }
        setState(null);
        router.push('/terms-and-conditions');
        return;
      }
      if (result.kind === 'changed' || result.kind === 'unverified') {
        const next = { ...result, revised: !!consent };
        review.current = next;
        setState(next);
        return;
      }
      if (result.kind === 'stale' || (result.kind === 'unchanged' && revision !== cart().revision)) {
        setState({ kind: 'stale' });
        return;
      }
      setState(null);
      if (result.kind === 'unchanged') {
        if (finalStep) setState({ kind: 'ready' });
        else if (current()) router.push('/terms-and-conditions');
        return;
      }
      return result;
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return {
    state, cancel, run,
    retry: () => run(),
    accept: () => state?.kind === 'changed' && run({ consent: state }),
  };
}
