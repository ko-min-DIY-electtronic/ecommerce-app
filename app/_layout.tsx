import '../global.css';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useCartStore } from '../store/cartStore';
import { useWishlistStore } from '../store/wishlistStore';
import { retryShoppingWrites, useStorageStatus } from '../store/shoppingStorage';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';

declare global {
  interface Window {
    frameworkReady?: () => void;
  }
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const writeError = useStorageStatus((state) => state.writeError);
  const [loaded] = useFonts({
    // Add custom fonts here if needed
  });

  useEffect(() => {
    if (typeof window !== 'undefined') window.frameworkReady?.();
  }, []);

  useEffect(() => {
    let active = true;
    setLoadError(false);
    Promise.all([
      useCartStore.persist.rehydrate(),
      useWishlistStore.persist.rehydrate(),
    ]).then(() => {
      if (!active) return;
      const hydrated = useCartStore.persist.hasHydrated() && useWishlistStore.persist.hasHydrated();
      setReady(hydrated);
      setLoadError(!hydrated);
    }).catch(() => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [attempt]);

  const resetSavedItems = async () => {
    setLoadError(false);
    try {
      await Promise.all([useCartStore, useWishlistStore].map((store) => {
        const { name, storage } = store.persist.getOptions();
        if (!name || !storage) throw new Error('Shopping storage unavailable');
        return storage.removeItem(name);
      }));
      setAttempt((value) => value + 1);
    } catch {
      setLoadError(true);
    }
  };

  if (!ready) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.loading}>
          {loadError ? (
            <>
              <Text style={styles.message}>Unable to load your saved cart and favorites.</Text>
              <Pressable accessibilityRole="button" style={styles.action} onPress={() => setAttempt((value) => value + 1)}>
                <Text style={styles.message}>Retry</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.action} onPress={resetSavedItems}>
                <Text style={styles.message}>Reset saved cart and favorites</Text>
              </Pressable>
            </>
          ) : <ActivityIndicator color="#FFFFFF" accessibilityLabel="Loading saved shopping data" />}
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (!loaded) return null;

  return (
    <>
      {writeError && (
        <View style={styles.warning}>
          <Text style={styles.message}>Cart or favorites changes could not be saved.</Text>
          <Pressable accessibilityRole="button" style={styles.action} onPress={() => { void retryShoppingWrites(); }}>
            <Text style={styles.message}>Retry saving</Text>
          </Pressable>
        </View>
      )}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="product/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="collection/[category]" options={{ headerShown: false }} />
        <Stack.Screen name="favorites" options={{ headerShown: false }} />
        <Stack.Screen name="checkout" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" options={{ presentation: 'modal' }} />
      </Stack>
      <StatusBar style="dark" />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center', padding: 24 },
  message: { color: '#FFFFFF', textAlign: 'center' },
  action: { padding: 16 },
  warning: { backgroundColor: '#733000', padding: 12 },
});
