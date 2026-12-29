import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '../../constants/colors';

function Field({ label, icon, error, multiline, ...input }) {
  const ref = useRef(null);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label} <Text style={styles.required}>*</Text></Text>
      <Pressable
        accessible={false}
        onPress={() => ref.current?.focus()}
        disabled={!input.editable}
        style={[styles.box, multiline && styles.multiline, focused && styles.focus, error && styles.invalid]}
      >
        <Ionicons name={icon} size={20} color={colors.text.icons} />
        <TextInput
          {...input}
          ref={ref}
          accessibilityLabel={label}
          style={[styles.input, multiline && styles.address]}
          multiline={multiline}
          placeholderTextColor={colors.text.tertiary}
          selectionColor={colors.primary}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </Pressable>
      <View style={styles.feedback}>
        {error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
        {multiline && <Text style={styles.count}>{input.value.length}/{input.maxLength}</Text>}
      </View>
    </View>
  );
}

export default function GuestCheckoutForm({ values, onChange, errors = {}, busy, children }) {
  const bind = field => ({
    value: values[field], onChangeText: value => onChange(field, value),
    editable: !busy, error: errors[field],
  });
  return (
    <View>
      <Text style={styles.title}>ဆက်သွယ်ရန်</Text>
      <Field {...bind('name')} label="အမည်" icon="person-outline"
        placeholder="အမည် ထည့်သွင်းပါ" maxLength={80} autoComplete="name" />
      <Field {...bind('phone')} label="ဖုန်းနံပါတ်" icon="call-outline"
        placeholder="09xxxxxxxxx" keyboardType="phone-pad" maxLength={30} autoComplete="tel" />
      {children && <>
        <Text style={styles.title}>ပို့ဆောင်ရမည့် နေရပ်လိပ်စာ</Text>
        {children}
        <Field {...bind('fullAddress')} label="လိပ်စာအတိအကျ" icon="location-outline"
          placeholder="အိမ်အမှတ်၊ လမ်း၊ ရပ်ကွက်" multiline maxLength={300} />
      </>}
    </View>
  );
}

const font = { fontFamily: 'NotoSansMyanmar-Regular', color: colors.text.primary };
const styles = StyleSheet.create({
  title: { ...font, fontSize: 16, marginBottom: 12 },
  group: { marginBottom: 16 },
  label: { ...font, fontSize: 14, marginBottom: 6 },
  required: { color: colors.error.main },
  box: {
    backgroundColor: colors.background.secondary, borderColor: colors.border.light,
    borderWidth: 2, borderRadius: 12, flexDirection: 'row', alignItems: 'center',
    gap: 12, paddingHorizontal: 14, minHeight: 56,
  },
  focus: { borderColor: colors.primary },
  invalid: { borderColor: colors.error.main },
  multiline: { alignItems: 'flex-start', paddingTop: 14 },
  input: { ...font, flex: 1, fontSize: 15, paddingVertical: 8, paddingHorizontal: 0 },
  address: { minHeight: 92, textAlignVertical: 'top', paddingTop: 0 },
  feedback: { flexDirection: 'row', justifyContent: 'space-between' },
  count: { marginLeft: 'auto', paddingTop: 4, fontSize: 12, color: colors.text.tertiary },
  error: { ...font, flexShrink: 1, fontSize: 13, color: '#B3261E', marginTop: 4 },
});
