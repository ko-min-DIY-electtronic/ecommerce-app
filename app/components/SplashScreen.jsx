import React, { useEffect } from 'react';
import {
  View,
  StyleSheet,
  Image,
  Text,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';

const LOGO_ASPECT_RATIO = 392 / 304;

/**
 * Splash Screen Component with Animations
 * @param {string} logoSource - Source for the logo image (require() or URI)
 * @param {number} duration - Duration in milliseconds before hiding (default: 3000)
 * @param {function} onFinish - Callback function when splash finishes
 */
export default function SplashScreen({
  logoSource,
  duration = 3000,
  onFinish,
}) {
  const { width: screenWidth } = useWindowDimensions();
  const logoWidth = Math.min(Math.max(screenWidth - 40, 200), 360);
  const logoHeight = Math.round(logoWidth / LOGO_ASPECT_RATIO);

  const logoScale = useSharedValue(0.5);
  const logoOpacity = useSharedValue(0);

  useEffect(() => {
    logoScale.value = withSequence(
      withTiming(1.1, {
        duration: 800,
        easing: Easing.out(Easing.ease),
      }),
      withTiming(1, {
        duration: 400,
        easing: Easing.inOut(Easing.ease),
      })
    );

    logoOpacity.value = withTiming(1, {
      duration: 1000,
      easing: Easing.out(Easing.ease),
    });

    const timer = setTimeout(() => {
      if (onFinish) {
        onFinish();
      }
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onFinish, logoScale, logoOpacity]);

  const logoAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: logoScale.value }],
      opacity: logoOpacity.value,
    };
  });

  return (
    <Animated.View
      entering={FadeIn.duration(300)}
      exiting={FadeOut.duration(300)}
      style={styles.container}
    >
      <View style={styles.background}>
        {/* Top right "Please wait" text */}
        <Animated.View
          entering={FadeIn.delay(500).duration(400)}
          style={styles.waitTextContainer}
        >
          <Text style={styles.waitText}>ခနစောင့်ပေးပါ</Text>
        </Animated.View>

        {/* Main Logo */}
        <Animated.View style={[styles.logoContainer, logoAnimatedStyle]}>
          {logoSource && (
            <Image
              source={logoSource}
              style={{ width: logoWidth, height: logoHeight }}
              resizeMode="contain"
            />
          )}
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
  background: {
    flex: 1,
    width: '100%',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  waitTextContainer: {
    position: 'absolute',
    top: 60,
    right: 20,
  },
  waitText: {
    fontSize: 12,
    color: '#000000',
    fontFamily: 'NotoSansMyanmar-Regular',
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
  },
});
