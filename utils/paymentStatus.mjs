import { COD, KPAY } from './checkoutSubmission.mjs';

export function paymentStatus(response, { owner, orderId, method }) {
  const order = response?.data;
  const account = order?.userId?._id ?? order?.userId;
  if (!response?.success || !owner || !orderId || order?._id !== orderId || account !== owner ||
      ![COD, KPAY].includes(order.paymentMethod) || (method && order.paymentMethod !== method)) {
    return 'unknown';
  }
  if (order.status === 'cancelled') return 'cancelled';
  if (order.status === 'failed') return 'failed';
  if (order.status === 'pending') return 'pending';
  if (!['confirm', 'confirmed', 'on-delivery', 'success'].includes(order.status)) return 'unknown';
  // A manual order status change alone is not a KBZPay receipt.
  if (order.paymentMethod === KPAY && order.kbz_trade_status !== 'PAY_SUCCESS') return 'unknown';
  if (order.deliveryPaymentType === 'pay_to_courier' && order.paymentMethod === KPAY &&
      (!(order.finalAmount > 0) || order.paidAmount !== order.finalAmount)) return 'unknown';
  return 'confirmed';
}

// Reuse an outstanding GET across focus changes or repeated payment callbacks.
const reads = new Map();
function readOnce(key, fetch) {
  if (!reads.has(key)) {
    reads.set(key, Promise.resolve(fetch()).finally(() => reads.delete(key)));
  }
  return reads.get(key);
}

export function pollPayment({ reference, fetch, current, report, schedule = setTimeout, cancel = clearTimeout }) {
  let stopped = false;
  let timer;
  const valid = () => !stopped && current();
  const check = async retries => {
    // Let same-turn focus changes settle before sharing a request. A stopped
    // listener must never register a placeholder result for the next one.
    await Promise.resolve();
    if (!valid()) return;
    const { owner, session, orderId } = reference;
    let status = 'unknown';
    try {
      const response = await readOnce(JSON.stringify([owner, session, orderId]),
        () => fetch(orderId));
      status = paymentStatus(response, reference);
    } catch {
      // A network error cannot tell us whether the payment was accepted.
    }
    if (!valid()) return;
    const again = retries < 20 && ['unknown', 'pending'].includes(status);
    report(status, again);
    if (again && valid()) timer = schedule(() => check(retries + 1), 3000);
  };
  void check(0);
  return () => {
    stopped = true;
    cancel(timer);
  };
}
