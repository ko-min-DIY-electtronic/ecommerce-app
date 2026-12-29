import { storeDialUrl, openStoreDialer } from '../utils/storeDialer';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Linking, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { storefrontOrigin } from '../utils/storefrontConfig';
import { getKbzpayUrl, parseUrl, readKbzpayMessage } from '../utils/storefrontPayment';

export default function WebStore() {
  const { paymentReturn } = useLocalSearchParams<{ paymentReturn?: string }>();
  if (!storefrontOrigin) {
    return (
      <SafeAreaView style={styles.container}>
        <Text>Web စတိုးလိပ်စာ သတ်မှတ်ထားရန် လိုအပ်ပါတယ်။</Text>
      </SafeAreaView>
    );
  }
  return <Storefront origin={storefrontOrigin} returning={paymentReturn === '1'} />;
}

function Storefront({ origin, returning }: { origin: string; returning: boolean }) {
  const returnUrl = origin + '/kpay-success';
  const [source, setSource] = useState(() => ({ uri: returning ? returnUrl : origin }));
  const webView = useRef<WebView>(null);
  const loaded = useRef(false);
  const trustedPage = useRef(false);
  const canGoBack = useRef(false);
  const openingPayment = useRef(false);
  const waitingForReturn = useRef(false);
  const handledReturn = useRef(returning);

  const navigateStorefront = useCallback((url: string) => {
    if (loaded.current && webView.current) {
      webView.current.injectJavaScript(
        `if (window.location.origin === ${JSON.stringify(origin)}) window.location.replace(${JSON.stringify(url)}); true;`,
      );
    } else {
      setSource({ uri: url });
    }
  }, [origin]);

  const resumePayment = useCallback(() => {
    if (handledReturn.current) return;
    handledReturn.current = true;
    waitingForReturn.current = false;
    navigateStorefront(returnUrl);
  }, [navigateStorefront, returnUrl]);

  useEffect(() => {
    if (returning) resumePayment();
  }, [resumePayment, returning]);

  useEffect(() => {
    let previousState = AppState.currentState;
    const stateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && previousState !== 'active' && waitingForReturn.current) {
        resumePayment();
      }
      previousState = state;
    });
    const backSubscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack.current || !webView.current) return false;
      webView.current.goBack();
      return true;
    });
    return () => {
      stateSubscription.remove();
      backSubscription.remove();
    };
  }, [resumePayment]);

  function openPayment(url: string) {
    if (openingPayment.current) return;
    openingPayment.current = true;
    waitingForReturn.current = true;
    handledReturn.current = false;
    void Linking.openURL(url).catch(() => {
      waitingForReturn.current = false;
      Alert.alert('KBZPay', 'ငွေပေးချေမှုစာမျက်နှာ ဖွင့်မရပါ။ ပြန်စမ်းပေးပါ။');
    }).finally(() => {
      openingPayment.current = false;
    });
  }

  const bridge = `
    if (window.top === window && window.location.origin === ${JSON.stringify(origin)}) {
      window.kominOpenKbzpay = function (url) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'komin:open-kbzpay', url: url }));
      };
    }
    true;
  `;

  return (
    <SafeAreaView style={styles.container}>
      <WebView
        ref={webView}
        source={source}
        domStorageEnabled
        originWhitelist={['*']}
        injectedJavaScriptBeforeContentLoaded={bridge}
        injectedJavaScript={bridge}
        onLoadStart={() => { loaded.current = false; trustedPage.current = false; }}
        onLoadEnd={({ nativeEvent }) => {
          loaded.current = true;
          trustedPage.current = parseUrl(nativeEvent.url)?.origin === origin;
        }}
        onNavigationStateChange={(navigation) => { canGoBack.current = navigation.canGoBack; }}
        onShouldStartLoadWithRequest={(request) => {
          if (parseUrl(request.url)?.origin === origin) return true;
          if (request.url === storeDialUrl && trustedPage.current && request.isTopFrame !== false) {
            void openStoreDialer();
            return false;
          }
          const paymentUrl = getKbzpayUrl(request.url);
          if (paymentUrl && request.isTopFrame !== false) openPayment(paymentUrl);
          return false;
        }}
        onOpenWindow={({ nativeEvent }) => {
          const paymentUrl = getKbzpayUrl(nativeEvent.targetUrl);
          if (paymentUrl) openPayment(paymentUrl);
          else if (parseUrl(nativeEvent.targetUrl)?.origin === origin) {
            navigateStorefront(nativeEvent.targetUrl);
          }
        }}
        onMessage={({ nativeEvent }) => {
          const paymentUrl = readKbzpayMessage(nativeEvent.url, origin, nativeEvent.data);
          if (paymentUrl) openPayment(paymentUrl);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
});
