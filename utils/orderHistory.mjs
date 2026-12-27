export const orderStatuses = [
  ['pending', 'အတည်ပြုရန် စောင့်ဆိုင်းဆဲ'],
  ['confirmed', 'လက်ခံပြီး'],
  ['on-delivery', 'ပို့ဆောင်နေဆဲ'],
  ['success', 'ပို့ဆောင်ပြီး'],
  ['cancelled', 'ပယ်ဖျက်ပြီး'],
];

const labels = new Map(orderStatuses);
export const statusLabel = status => labels.get(status) ?? 'အခြေအနေ မသိရသေးပါ';
export const canReorder = order => order?.status === 'success';
export const filterOrders = (orders, filter) =>
  filter === 'all' ? orders : orders.filter(order => order.status === filter);

export function orderDate(date) {
  const value = new Date(date);
  if (!date || !Number.isFinite(value.getTime())) return '';
  return value.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const orderScope = (owner, session) => ['orders', owner, session];
export const historyKey = (owner, session) => [...orderScope(owner, session), 'history'];

export function historyQuery(owner, session, fetchOrders) {
  return {
    queryKey: historyKey(owner, session),
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      const response = await fetchOrders();
      const rows = response?.data?.orders;
      if (!owner || !response?.success || !Array.isArray(rows)) throw new Error('Invalid history');
      // The authenticated legacy list omits userId. Never accept an explicit mismatch.
      return rows.map(row => {
        const user = row?.userId?._id ?? row?.userId;
        if (!row?._id || (user != null && user !== owner)) throw new Error('Invalid order');
        // Discard the nested product and contact data from the history cache.
        return { _id: row._id, status: row.status, createdAt: row.createdAt,
          ...(row.deliveryPaymentType === 'pay_to_courier' && { courier: true }) };
      }).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    },
  };
}

export function watchOrders(client, cart, checkout) {
  const stopCart = cart.subscribe((next, previous) => {
    if (next.session !== previous.session || next.owner !== previous.owner) {
      client.removeQueries({ queryKey: orderScope(previous.owner, previous.session) });
    }
  });
  const stopCheckout = checkout.subscribe((next, previous) => {
    const { owner, session } = cart.getState();
    if (!owner || next.checkoutData.orderResponse === previous.checkoutData.orderResponse) return;
    // A new receipt, cancellation or confirmation can affect both list and detail.
    void client.invalidateQueries({ queryKey: orderScope(owner, session) });
  });
  return () => { stopCart(); stopCheckout(); };
}
