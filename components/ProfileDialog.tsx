import { formatCurrency } from '../utils/currency';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useProfileStore } from '../store/profileStore';

export interface SampleOrder {
  id: number;
  date: string;
  status: string;
  total: number;
  items: { name: string; quantity: number }[];
}

export type ProfileDialogContent = 'edit' | 'shipping' | 'payment' | 'logout' | SampleOrder;

export function ProfileDialog({ content, onClose }: { content: ProfileDialogContent; onClose: () => void }) {
  const profile = useProfileStore.getState();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [address, setAddress] = useState(profile.address);
  const [error, setError] = useState('');
  const title = typeof content === 'object' ? 'Sample order details'
    : { edit: 'Edit Profile', shipping: 'Shipping Address', payment: 'Payment Methods', logout: 'Log Out' }[content];

  const save = () => {
    if (content === 'edit') {
      if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError('Enter your name and a valid email address.');
        return;
      }
      profile.updateProfile(name.trim(), email.trim());
    } else if (content === 'shipping') {
      const digits = phone.replace(/\D/g, '');
      if (!address.trim() || !/^[+\d\s()-]+$/.test(phone) || digits.length < 7 || digits.length > 15) {
        setError('Enter a delivery address and a phone number with 7–15 digits.');
        return;
      }
      profile.updateShipping(phone.trim(), address.trim());
    } else if (content === 'logout') {
      profile.logOut();
    }
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.panel} accessibilityViewIsModal>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text style={styles.title}>{title}</Text>
            {content === 'edit' && (
              <>
                <Text style={styles.label}>Full name</Text>
                <TextInput accessibilityLabel="Full name" style={styles.input} value={name} onChangeText={setName} autoComplete="name" />
                <Text style={styles.label}>Email</Text>
                <TextInput accessibilityLabel="Email" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
                <Text style={styles.note}>Demo profile changes are kept for this app session.</Text>
              </>
            )}
            {content === 'shipping' && (
              <>
                <Text style={styles.label}>Phone number</Text>
                <TextInput accessibilityLabel="Phone number" style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
                <Text style={styles.label}>Delivery address</Text>
                <TextInput accessibilityLabel="Delivery address" style={styles.input} value={address} onChangeText={setAddress} multiline />
                <Text style={styles.note}>Used to prefill your next demo checkout.</Text>
              </>
            )}
            {content === 'payment' && <Text style={styles.note}>Demo checkout does not collect payments. No payment methods are saved.</Text>}
            {content === 'logout' && <Text style={styles.note}>Leave the demo profile and clear its contact and delivery details? Your cart and favorites will stay available as a guest.</Text>}
            {typeof content === 'object' && (
              <>
                <Text style={styles.note}>Sample order #{content.id} • {content.date}</Text>
                <Text style={styles.label}>{content.status}</Text>
                {content.items.map((item, index) => <Text key={index} style={styles.label}>{item.quantity} × {item.name}</Text>)}
                <Text style={styles.label}>Total: {formatCurrency(content.total)}</Text>
                <Text style={styles.note}>This sample order is separate from your demo checkout confirmations.</Text>
              </>
            )}
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            {(content === 'edit' || content === 'shipping' || content === 'logout') && (
              <Pressable accessibilityRole="button" style={styles.button} onPress={save}>
                <Text style={styles.buttonText}>{content === 'logout' ? 'Confirm log out' : 'Save changes'}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" style={styles.close} onPress={onClose}>
              <Text style={styles.label}>{content === 'payment' || typeof content === 'object' ? 'Close' : 'Cancel'}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000000AA', padding: 24 },
  panel: { width: '100%', maxWidth: 480, maxHeight: '90%', backgroundColor: '#1A1A1A', borderRadius: 16 },
  content: { padding: 24 },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '600', marginBottom: 16 },
  label: { color: '#FFFFFF', fontSize: 16, marginVertical: 8 },
  input: { color: '#FFFFFF', borderWidth: 1, borderColor: '#777777', padding: 12, borderRadius: 8, fontSize: 16 },
  note: { color: '#CCCCCC', lineHeight: 22, marginVertical: 12 },
  error: { color: '#FF7676', marginVertical: 12 },
  button: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 8, alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#000000', fontWeight: '600' },
  close: { padding: 8, alignItems: 'center' },
});
