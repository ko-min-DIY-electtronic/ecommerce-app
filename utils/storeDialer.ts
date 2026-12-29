import { Alert, Linking } from 'react-native';

export const storeNumber = '09 665 055 889';
export const storeDialUrl = 'tel:' + storeNumber.replaceAll(' ', '');
let opening = false;

export async function openStoreDialer() {
  if (opening) return;
  opening = true;
  try {
    await Linking.openURL(storeDialUrl);
  } catch {
    Alert.alert('ဖုန်းခေါ်မျက်နှာပြင် ဖွင့်မရပါ။', 'ဆိုင်ဖုန်း ' + storeNumber);
  } finally {
    opening = false;
  }
}
