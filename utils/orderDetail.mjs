import { COD, KPAY } from './checkoutSubmission.mjs';
import { paymentStatus } from './paymentStatus.mjs';
import { historyKey, orderScope } from './orderHistory.mjs';

const amount = value => {
  if (typeof value === 'string' && value.trim()) value = Number(value);
  return Number.isFinite(value) && value >= 0 ? value : null;
};

export function lineAmount(product) {
  const price = amount(product?.unitPrice);
  const quantity = amount(product?.quantity);
  const discount = product?.isDiscounted ? amount(product.discountPercentage) : 0;
  if (price === null || !Number.isSafeInteger(quantity) || !quantity ||
      discount === null || discount > 100) return null;
  const total = price * quantity * (1 - discount / 100);
  return amount(total);
}

export function orderSummary(order) {
  const products = Array.isArray(order.products) ? order.products : [];
  const lines = products.map(lineAmount);
  const sum = lines.length && !lines.includes(null) ? amount(lines.reduce((a, b) => a + b, 0)) : null;
  // Some historical unit prices are retail even when a wholesale subtotal was charged.
  const subtotal = amount(order.subTotal) ?? amount(order.subtotal) ?? sum;
  const courier = order.deliveryPaymentType === 'pay_to_courier';
  const base = courier ? null : amount(order.delivery?.baseDeliveryFee);
  const fee = courier ? null : amount(order.delivery?.calculatedDeliveryFee) ?? base;
  const extra = base !== null && fee > base ? fee - base : 0;
  const tax = amount(order.tax ?? 0);
  const discount = amount(order.discount ?? 0);
  const total = amount(order.finalAmount) ?? amount(order.totalAmount) ??
    (courier ? subtotal : subtotal !== null && fee !== null && tax !== null && discount !== null
      ? amount(subtotal + fee + tax - discount) : null);
  return {
    ...(courier && { courier, paid: amount(order.paidAmount) }),
    products, subtotal, shipping: extra ? base : fee, extra, tax, discount, total,
    weight: amount(order.delivery?.totalWeight),
    showLineTotals: sum !== null && Math.abs(subtotal - sum) < 0.01,
  };
}

export function paymentInfo(order, owner, draft) {
  const method = order.paymentMethod;
  const label = method === COD ? 'အိမ်အရောက်ငွေချေ' : method === KPAY ? 'KBZPay'
    : method === 'cash-down' ? 'ငွေကြိုရှင်း' : typeof method === 'string' && method || 'မသိရသေးပါ';
  const reference = { owner, orderId: order._id, method };
  const status = paymentStatus({ success: true, data: order }, reference);
  const verified = method === KPAY && status === 'confirmed';
  const canCheck = Boolean(owner && owner === (order.userId?._id ?? order.userId) &&
    order._id && draft?.orderResponse?.orderId === order._id &&
    [COD, KPAY].includes(method) && (!draft.attempt?.method || method === draft.attempt.method));
  return { label, verified, canCheck };
}

export function checkedOrder(response, owner, id) {
  const order = response?.data;
  if (!owner || !id || !response?.success || order?._id !== id ||
      (order.userId?._id ?? order.userId) !== owner) throw new Error('Invalid order');
  return order;
}

export const detailKey = (owner, session, id) => [...orderScope(owner, session), 'detail', id];

export function syncStatus(client, owner, session, order) {
  const key = historyKey(owner, session);
  const history = client.getQueryData(key);
  const row = history?.find(entry => entry._id === order._id);
  if (!row || row.status === order.status || !order.status) return;
  // Updating one row must not extend the freshness of the entire list.
  const updatedAt = client.getQueryState(key).dataUpdatedAt;
  client.setQueryData(key, history.map(item => item === row ? { ...row, status: order.status } : item),
    { updatedAt });
}

export function detailQuery(client, owner, session, id, fetchOrder) {
  const queryKey = detailKey(owner, session, id);
  const history = client.getQueryData(historyKey(owner, session));
  const row = history?.find(item => item._id === id);
  const cached = client.getQueryData(queryKey);
  return {
    queryKey, retry: false,
    staleTime: cached && row && cached.status !== row.status ? 0 : 30_000,
    queryFn: async ({ signal }) => {
      const order = checkedOrder(await fetchOrder(id), owner, id);
      if (!signal.aborted) syncStatus(client, owner, session, order);
      return order;
    },
  };
}
