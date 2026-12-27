import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const instructions = 'ပစ္စည်းလက်ခံချိန်တွင် ပို့ဆောင်ခနှင့် ဝန်ပိုကြေးရှိပါက ထိုကြေးကိုပါ ပို့ဆောင်သူထံ တိုက်ရိုက်ပေးချေပါ။';

export default function CourierNotice({ summary = false }) {
  if (summary) {
    return (
      <View style={[styles.notice, styles.summary]}>
        <Text style={styles.title}>Delivery ပို့ဆောင်ခ ထည့်မတွက်ထားပါ။</Text>
        <Text style={styles.body}>{instructions}</Text>
      </View>
    );
  }

  return (
    <Text style={[styles.notice, styles.body]}>
      ပစ္စည်းဖိုးတွင် ပို့ဆောင်ခ မပါဝင်ပါ။ {instructions}
    </Text>
  );
}

const styles = StyleSheet.create({
  notice: { backgroundColor: '#FFF7E1', padding: 12, marginVertical: 8 },
  summary: { borderColor: '#F4D898', borderWidth: 1, borderRadius: 12 },
  title: { color: '#65420B', fontWeight: 'bold', lineHeight: 26, marginBottom: 4 },
  body: { color: '#65420B', lineHeight: 24 },
});
