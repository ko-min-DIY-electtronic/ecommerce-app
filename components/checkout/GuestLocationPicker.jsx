import { useState } from 'react';
import { FlatList, Keyboard, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '../../constants/colors';

export default function GuestLocationPicker({ label, icon, value, options, disabled, onSelect, error }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const locked = disabled || !options.length;
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label} <Text style={styles.required}>*</Text></Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ' ' + (value || 'ရွေးချယ်ပါ')}
        accessibilityState={{ disabled: locked, expanded: open }}
        style={[styles.box, locked && styles.disabled, open && styles.focus, error && styles.invalid]}
        disabled={locked}
        onPress={() => { Keyboard.dismiss(); setOpen(true); }}
      >
        <Ionicons name={icon} size={20} color={colors.text.icons} />
        <Text style={[styles.text, !value && styles.placeholder]}>{value || label + ' ရွေးချယ်ပါ'}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.text.secondary} />
      </Pressable>
      {error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
      <Modal visible={open && !locked} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={styles.text}>{label} ရွေးချယ်ပါ</Text>
              <Pressable accessibilityLabel="ပိတ်မယ်" accessibilityRole="button" hitSlop={10} onPress={close}>
                <Ionicons name="close" size={24} color={colors.primary} />
              </Pressable>
            </View>
            <FlatList
              data={options}
              keyExtractor={item => item}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.row}
                  accessibilityRole="button"
                  accessibilityState={{ selected: item === value }}
                  onPress={() => { close(); onSelect(item); }}
                >
                  <Text style={styles.text}>{item}</Text>
                  {item === value && <Ionicons name="checkmark" size={20} color={colors.primary} />}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const font = { fontFamily: 'NotoSansMyanmar-Regular', color: colors.text.primary };
const row = { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 56 };
const styles = StyleSheet.create({
  group: { marginBottom: 16 },
  label: { ...font, fontSize: 14, marginBottom: 6 },
  required: { color: colors.error.main },
  box: { ...row, backgroundColor: colors.background.secondary, borderWidth: 2, borderColor: colors.border.light, borderRadius: 12 },
  text: { ...font, fontSize: 15, flex: 1 },
  placeholder: { color: colors.text.tertiary },
  disabled: { opacity: 0.65 },
  focus: { borderColor: colors.primary },
  invalid: { borderColor: colors.error.main },
  error: { ...font, fontSize: 13, color: '#B3261E', marginTop: 4 },
  backdrop: { flex: 1, backgroundColor: colors.background.darkOverlay, padding: 24, justifyContent: 'center' },
  sheet: { backgroundColor: colors.white, borderRadius: 16, maxHeight: '75%', overflow: 'hidden' },
  header: { ...row, backgroundColor: colors.background.secondary },
  row: { ...row, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border.light },
});
