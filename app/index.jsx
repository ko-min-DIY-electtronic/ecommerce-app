import { pendingGuest } from '../services/order/guest';
import { hasPendingOrder } from '../store/checkoutStore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Redirect, router, usePathname } from 'expo-router';
import { useAuthStore, initializeShopping } from '../store/authStore';
import { View } from 'react-native';
import { storefrontOrigin } from '../utils/storefrontConfig';
import SplashScreen from './components/SplashScreen';

export default function Index() {
  if (storefrontOrigin) return <Redirect href="/web-store" />;
  return <NativeIndex />;
}

function NativeIndex() {
  const isHydrated = useAuthStore(state => state.isHydrated);
  const pathname = usePathname();
  const hasNavigated = useRef(false);
  const hasInitialized = useRef(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [splashFinished, setSplashFinished] = useState(false);
  const [authResult, setAuthResult] = useState({
    authenticated: false,
    reason: 'guest',
  });

  // Initialize auth after Zustand rehydrates from storage
  useEffect(() => {
    if (!isHydrated || hasInitialized.current) return;
    hasInitialized.current = true;

    const init = async () => {
      try {
        if (typeof window !== 'undefined') {
          window.frameworkReady?.();
        }
        const result = await initializeShopping();
        setAuthResult(result);
      } catch (error) {
        console.warn('Error initializing auth in index');
      } finally {
        setIsInitialized(true);
      }
    };

    init();
  }, [isHydrated]);

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
    setSplashFinished(true);
  }, []);

  // Navigate after splash finishes and auth is initialized
  useEffect(() => {
    if (!isInitialized || !splashFinished) return;
    if (hasNavigated.current) return;

    if (pathname !== '/') {
      hasNavigated.current = true;
      return;
    }

    const timer = setTimeout(() => {
      if (hasNavigated.current) return;
      hasNavigated.current = true;

      if (authResult.reason === 'expired') {
        router.replace('/auth/login');
        return;
      }

      if (authResult.authenticated) {
        router.replace(hasPendingOrder() ? '/payment_result' : '/(tabs)');
      } else {
        pendingGuest().catch(() => null).then(pending => {
          if (!useAuthStore.getState().user) router.replace(pending ? '/payment_result' : '/auth/onboarding');
        });
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [isInitialized, splashFinished, authResult, pathname]);

  if (showSplash) {
    return (
      <SplashScreen
        logoSource={require('../assets/images/splashicon.png')}
        duration={3000}
        onFinish={handleSplashFinish}
      />
    );
  }

  return <View style={{ flex: 1 }} />;
}
