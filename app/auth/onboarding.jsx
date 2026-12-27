import React, { useRef } from 'react';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '../components/Button';
import { colors } from '../../constants/colors';

const storePhone = '09 665 055 889';
const dialUrl = 'tel:' + storePhone.replaceAll(' ', '');

export default function OnboardingScreen() {
  const { continueAsGuest } = useAuthStore();
  const openingDialer = useRef(false);

  const openDialer = async () => {
    if (openingDialer.current) return;
    openingDialer.current = true;
    try {
      await Linking.openURL(dialUrl);
    } catch {
      Alert.alert('ဖုန်းခေါ်မျက်နှာပြင် ဖွင့်မရပါ။', 'ဆိုင်ဖုန်း ' + storePhone);
    } finally {
      openingDialer.current = false;
    }
  };

  const handleGuestLogin = () => {
    continueAsGuest();
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.textContainer}>
          <Image
            source={require('../../assets/images/komin.jpg')}
            style={styles.logo}
          />
          <Text style={styles.title}>Ko Min D.I.Y Store</Text>
          <Text style={styles.description}>
            သင်ရဲ့ D.I.Y လိုအပ်ချက်များအတွက် တစ်နေရာတည်းမှာ ရရှိနိုင်သော ဆိုင်
            မှ ကြိုဆိုပါတယ်ဗျ
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'ဆိုင်သို့ ဆက်သွယ်ရန် ' + storePhone}
          accessibilityHint="ဖုန်းခေါ်မျက်နှာပြင် ဖွင့်မည်"
          onPress={openDialer}
          style={({ pressed }) => [styles.contact, pressed && styles.contactPressed]}
        >
          <View style={styles.phoneIcon}>
            <Feather name="phone" size={22} color={colors.text.light} />
          </View>
          <View style={styles.phoneInfo}>
            <Text style={styles.phoneLabel}>ဆိုင်သို့ ဆက်သွယ်ရန်</Text>
            <View style={styles.phoneRow}>
              <Text style={styles.phoneNumber} numberOfLines={1} adjustsFontSizeToFit>
                {storePhone}
              </Text>
              <Feather name="arrow-up-right" size={16} color={colors.primary} />
            </View>
          </View>
        </Pressable>

        <View style={styles.buttonContainer}>
          <Button
            title="အကောင့်ပြန်ဝင်မယ်"
            onPress={() => router.push('/auth/login')}
            variant="filled"
            size="large"
            backgroundColor={colors.text.secondary}
            textColor={colors.text.light}
            style={styles.button}
          />

          <Button
            title="အကောင့်အသစ်ဖွင့်မယ်"
            onPress={() => router.push('/auth/signup')}
            variant="filled"
            size="large"
            backgroundColor={colors.text.secondary}
            textColor={colors.text.light}
            style={styles.button}
          />

          <Button
            title="ဧည့်သည်အကောင့်နဲ့ဝင်မယ်"
            onPress={handleGuestLogin}
            variant="outline"
            size="large"
            borderColor={colors.text.secondary}
            textColor={colors.text.secondary}
            style={styles.button}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  logo: {
    width: 100,
    height: 100,
    borderRadius: 10,
    marginBottom: 20,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  textContainer: {
    marginBottom: 16,
  },
  title: {
    fontSize: 30,
    fontWeight: 'bold',
    color: colors.text.secondary,
    marginBottom: 20,
    fontFamily: 'NotoSansMyanmar-Regular',
  },
  description: {
    fontSize: 14,
    color: colors.text.secondary,
    letterSpacing: 0.5,
    lineHeight: 28,
    fontFamily: 'NotoSansMyanmar-Regular',
  },
  contact: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    gap: 12,
    marginBottom: 24,
  },
  contactPressed: {
    opacity: 0.7,
  },
  phoneIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneInfo: {
    flexShrink: 1,
  },
  phoneLabel: {
    fontFamily: 'NotoSansMyanmar-Regular',
    fontSize: 12,
    color: colors.text.tertiary,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  phoneNumber: {
    flexShrink: 1,
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
  },
  buttonContainer: {
    gap: 16,
  },
  button: {
    width: '100%',
  },
});
