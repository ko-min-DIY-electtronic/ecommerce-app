import { ActivityIndicator, Modal, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import colors from '../constants/colors';

const errors = {
  read: 'အော်ဒါကို စစ်ဆေးမရပါ။ နောက်တစ်ကြိမ် ပြန်စစ်ပါ။',
  pending: 'ယခင်အော်ဒါရဲ့ ငွေချေမှုကို အရင်စစ်ဆေးပါ။',
  status: 'ပို့ဆောင်ပြီးသော အော်ဒါကိုသာ ပြန်မှာနိုင်ပါတယ်။',
  empty: 'ပြန်မှာနိုင်တဲ့ ပစ္စည်းစာရင်း မရှိပါ။',
};
const reasons = {
  unavailable: 'လက်ရှိ ဝယ်ယူမရပါ',
  limit: 'လက်ကျန်အထိ Cart ထဲမှာ ရှိပြီးသားပါ',
  invalid: 'ပစ္စည်းအချက်အလက် မပြည့်စုံပါ',
  mismatch: 'မူလပစ္စည်းနဲ့ မကိုက်ညီပါ',
  unknown: 'လိုင်းပြတ်လို့ သို့မဟုတ် အချက်အလက် မရလို့ စစ်မရပါ',
};

function Line({ item }) {
  return (
    <View style={styles.line}>
      <Text style={styles.name}>{item.name}</Text>
      {item.add ? <>
        <Text style={item.add < item.wanted ? styles.warning : styles.text}>
          {item.wanted} ခုထဲက {item.add} ခု ထပ်ထည့်နိုင်ပါတယ်။
        </Text>
        <Text style={styles.text}>
          ထည့်ပြီးရင် စုစုပေါင်း {item.total} ခု · တစ်ခု MMK {item.price.toLocaleString()}
        </Text>
      </> : <Text style={styles.warning}>{reasons[item.reason]}</Text>}
    </View>
  );
}

function Button({ children, onPress, primary }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, primary && styles.primary]}>
      <Text style={[styles.name, primary && styles.white]}>{children}</Text>
    </Pressable>
  );
}

export default function ReorderReview({ state, actions }) {
  if (!state) return null;
  const { review, error, changed, loading } = state;
  const lines = review?.lines ?? [];
  const sections = [
    { title: 'ထပ်ထည့်နိုင်တာ', data: lines.filter(row => row.add) },
    { title: 'ထပ်ထည့်မရတာ', data: lines.filter(row => !row.add && row.reason !== 'unknown') },
    { title: 'အတည်မပြုနိုင်သေးတာ', data: lines.filter(row => row.reason === 'unknown') },
  ].filter(group => group.data.length);
  return (
    <Modal transparent animationType="fade" onRequestClose={actions.cancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>ပြန်မှာမယ့် ပစ္စည်းများ</Text>
          {loading && <View style={styles.loading}>
            <ActivityIndicator color={colors.button.primary} />
            <Text style={styles.text}>ဈေးနှုန်းနဲ့ လက်ကျန် စစ်နေပါတယ်…</Text>
          </View>}
          {error && <Text style={styles.warning}>{errors[error]}</Text>}
          {changed && <Text accessibilityLiveRegion="polite" style={styles.warning}>
            အချက်အလက် ပြောင်းသွားပါတယ်။ ပြန်စစ်ပြီးမှ အတည်ပြုပါ။
          </Text>}
          {review && <SectionList
            style={styles.list}
            sections={sections}
            stickySectionHeadersEnabled={false}
            keyExtractor={(item, index) => String(index)}
            renderSectionHeader={({ section }) => (
              <Text style={styles.section}>{section.title} · {section.data.length} မျိုး</Text>
            )}
            renderItem={({ item }) => <Line item={item} />}
          />}
          {error === 'pending' && (
            <Button onPress={() => { actions.cancel(); router.push('/payment_result'); }}>ငွေချေမှု ပြန်စစ်မယ်</Button>
          )}
          {(error === 'read' || lines.some(row => row.reason === 'unknown')) && (
            <Button onPress={actions.retry}>ပြန်စစ်မယ်</Button>
          )}
          {review?.additions.length > 0 && (
            <Button primary onPress={() => actions.confirm(review)}>
              ရနိုင်တဲ့ {review.additions.length} မျိုး Cart ထဲထည့်မယ်
            </Button>
          )}
          <Button onPress={actions.cancel}>မထည့်တော့ပါ</Button>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(0,0,0,0.48)' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 8, maxHeight: '92%' },
  loading: { alignItems: 'center', paddingVertical: 16, gap: 8 },
  title: { fontSize: 18, fontWeight: '600', color: colors.text.primary },
  list: { flexGrow: 0, flexShrink: 1 },
  section: { fontSize: 14, color: '#444444', backgroundColor: '#F4F4F4', padding: 8, borderRadius: 8 },
  line: { paddingVertical: 12, gap: 4, borderBottomWidth: 1, borderBottomColor: colors.border.light },
  name: { fontSize: 15, fontWeight: '500', color: colors.text.primary },
  text: { fontSize: 14, color: '#494949' },
  warning: { fontSize: 14, color: '#934200' },
  button: { minHeight: 46, padding: 8, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  primary: { backgroundColor: '#111111' },
  white: { color: '#FFFFFF' },
});
