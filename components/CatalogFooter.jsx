import { ActivityIndicator, Pressable, Text } from 'react-native';

export default function CatalogFooter({ loading, retry }) {
  if (loading) return <ActivityIndicator style={{ padding: 16 }} />;
  if (!retry) return null;
  return (
    <Pressable accessibilityRole="button" onPress={retry} style={{ padding: 16 }}>
      <Text style={{ textAlign: 'center' }}>ထပ်မံရယူရန် နှိပ်ပါ</Text>
    </Pressable>
  );
}
