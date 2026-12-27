import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

const money = number => 'MMK ' + number.toLocaleString();

function Line({ item: { before, after } }) {
  return (
    <View style={styles.line}>
      <Text style={styles.bold}>{before.name}</Text>
      <Text style={styles.text}>မူလ · {before.quantity} ခု × {money(before.price)}</Text>
      {after ? <>
        <Text style={styles.text}>အသစ် · {after.quantity} ခု × {money(after.price)}</Text>
        {before.unitWeight !== after.unitWeight && (
          <Text style={styles.text}>တစ်ခုအလေးချိန် {before.unitWeight} kg → {after.unitWeight} kg</Text>
        )}
      </> : <Text style={styles.warning}>မရနိုင်တော့လို့ Cart ကနေ ဖယ်မယ်။</Text>}
    </View>
  );
}

function Button({ primary, children, onPress }) {
  return (
    <Pressable accessibilityRole="button" style={[styles.button, primary && styles.primary]} onPress={onPress}>
      <Text style={[styles.bold, primary && styles.white]}>{children}</Text>
    </Pressable>
  );
}

export default function StockReview({ review }) {
  const { state, accept, cancel, retry } = review;
  if (!state) return null;
  const { kind, done, total, changes, failures, revised } = state;
  const checking = kind === 'checking';
  const loading = checking || kind === 'delivery';
  return (
    <Modal transparent animationType="fade" onRequestClose={kind === 'delivery' ? () => {} : cancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            {loading ? 'စစ်ဆေးနေပါတယ်' : 'စျေးခြင်းကို ပြန်စစ်ပါ'}
          </Text>
          {loading && <>
            <ActivityIndicator />
            <Text style={styles.text}>
              {checking ? 'ပစ္စည်း ' + total + ' မျိုးအနက် ' + done + ' မျိုး စစ်ပြီးပါပြီ။' : 'လိပ်စာနဲ့ ပို့ခ ပြန်စစ်နေပါတယ်။'}
            </Text>
          </>}
          {kind === 'changed' && <>
            {revised && <Text style={styles.warning}>ထပ်ပြောင်းသွားလို့ ပြန်အတည်ပြုပေးပါ။</Text>}
            <FlatList
              style={styles.list}
              data={changes}
              keyExtractor={row => String(row.before.id)}
              renderItem={Line}
            />
            <Text style={styles.text}>မူလပစ္စည်းဖိုး · {money(state.beforeTotal)}</Text>
            <Text style={styles.bold}>ပစ္စည်းဖိုးအသစ် · {money(state.afterTotal)}</Text>
            <Button primary onPress={accept}>
              {state.items.length ? 'အတည်ပြုပြီး ဆက်မယ်' : 'အားလုံးဖယ်မယ်'}
            </Button>
          </>}
          {kind === 'unverified' && <>
            <Text style={styles.warning}>ပစ္စည်းအားလုံး စစ်မရသေးပါ။ စျေးခြင်းကို မပြင်ထားပါ။</Text>
            {!!failures?.length && <Text style={styles.text} numberOfLines={3}>{failures.join('၊ ')}</Text>}
            <Button primary onPress={retry}>ပြန်စစ်မယ်</Button>
          </>}
          {kind === 'stale' && <Text style={styles.text}>စျေးခြင်း ပြောင်းသွားပါတယ်။ အရေအတွက်နဲ့ ပစ္စည်းဖိုးကို ပြန်စစ်ပါ။</Text>}
          {kind === 'ready' && <Text style={styles.text}>စစ်ပြီးပါပြီ။ အော်ဒါတင်ရန် ထပ်နှိပ်ပါ။</Text>}
          {kind !== 'delivery' && <Button onPress={cancel}>
            {checking ? 'ရပ်မယ်' : kind === 'changed' ? 'မပြင်တော့ပါ' : 'ပိတ်မယ်'}
          </Button>}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.5)' },
  card: { backgroundColor: '#FFFFFF', padding: 18, borderRadius: 18, gap: 10, maxHeight: '90%' },
  list: { flexGrow: 0, flexShrink: 1 },
  line: { gap: 4, paddingVertical: 12, borderBottomColor: '#DDD', borderBottomWidth: 1 },
  title: { fontSize: 18, fontWeight: '600', color: '#111' },
  bold: { fontSize: 15, fontWeight: '600', color: '#111' },
  text: { fontSize: 14, color: '#444' },
  warning: { fontSize: 14, color: '#923500' },
  button: { minHeight: 46, padding: 8, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  primary: { backgroundColor: '#111' },
  white: { color: '#FFF' },
});
