import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useCartStore } from '../store/cartStore';
import lookup from '../services/products/getProductById';
import { productKey } from '../utils/productDetail.mjs';
import { createAddition } from '../utils/liveAddition.mjs';

function confirm({ next, existing, wanted, original, basis }) {
  const lines = [
    next.name,
    existing ? 'Cart ထဲမှာ ' + existing + ' ခု · တစ်ခု MMK ' + original.price.toLocaleString() : '',
    next.quantity < wanted ? 'လက်ကျန် ' + next.quantity + ' ခုသာ ရှိပါတယ်။' : '',
    basis && basis.price !== next.price ? 'ယခင်တစ်ခုဈေး MMK ' + basis.price.toLocaleString() : '',
    'ထပ်ထည့်မယ် ' + (next.quantity - existing) + ' ခု · စုစုပေါင်း ' + next.quantity + ' ခု',
    'တစ်ခု MMK ' + next.price.toLocaleString() + ' · စုစုပေါင်း MMK ' + (next.price * next.quantity).toLocaleString(),
    'တစ်ခုအလေးချိန် ' + next.unitWeight + ' kg',
  ];
  return new Promise(resolve => Alert.alert('အချက်အလက် ပြောင်းသွားပါတယ်', lines.filter(Boolean).join('\n'), [
    { text: 'မထည့်တော့ပါ', onPress: () => resolve(false), style: 'cancel' },
    { text: 'အတည်ပြုမယ်', onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) }));
}

const messages = {
  limit: 'လက်ကျန် မလုံလောက်လို့ ထပ်ထည့်မရပါ။',
  missing: 'ဒီပစ္စည်း မရှိတော့ပါ။',
  invalid: 'ပစ္စည်းအချက်အလက် မမှန်ပါ။ ထပ်ထည့်မရပါ။',
  stale: 'Cart ပြောင်းသွားပါတယ်။ ပြန်စစ်ပြီးမှ ထည့်ပါ။',
  retry: 'လက်ကျန်နဲ့ ဈေးနှုန်း စစ်မရပါ။ ပြန်စမ်းပါ။',
};

export function useLiveAddition() {
  const [busy, setBusy] = useState(false);
  const navigation = useNavigation();
  const client = useQueryClient();
  const lock = useRef(null);
  const action = useMemo(() => createAddition({
    getCart: useCartStore.getState, lookup, confirm,
    refreshed: product => {
      const queryKey = productKey(product.productCode);
      void client.cancelQueries({ queryKey, exact: true });
      client.setQueryData(queryKey, product);
    },
  }), [client]);
  useLayoutEffect(() => {
    const cancel = () => {
      lock.current = null;
      action.cancel();
      setBusy(false);
    };
    const off = navigation.addListener('blur', cancel);
    const unsubscribe = useCartStore.subscribe((next, old) => {
      if (next.session !== old.session) cancel();
    });
    return () => { off(); unsubscribe(); cancel(); };
  }, [action, navigation]);

  async function add(source, count) {
    if (lock.current || !navigation.isFocused()) return false;
    const ticket = {};
    lock.current = ticket;
    setBusy(true);
    const result = await action.add(source, count);
    if (ticket !== lock.current) return false;
    lock.current = null;
    setBusy(false);
    if (messages[result]) Alert.alert('Cart ထဲ မထည့်ရသေးပါ', messages[result]);
    return result === 'added';
  }
  return { busy, add };
}
