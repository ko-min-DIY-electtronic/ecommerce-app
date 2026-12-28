export function guestPhone(raw) {
  const phone = raw.replace(/[၀-၉]/g, n => n.charCodeAt(0) - 4160).replace(/[ -]/g, '').replace(/^\+959/, '09');
  return /^09\d{7,9}$/.test(phone) ? phone : '';
}

export function guestOutcome(data, attempt) {
  if (!data?.orderId || !attempt || data.paymentReview ||
      (attempt.orderId && attempt.orderId !== data.orderId) ||
      data.paymentMethod !== attempt.method || data.finalAmount !== attempt.expectedTotal) return 'unknown';
  if (data.status === 'cancelled') return 'cancelled';
  if (!['pending', 'confirmed', 'on-delivery', 'success'].includes(data.status)) return 'unknown';
  if (data.paymentMethod === 'cash-on-delivery') return 'accepted';
  return data.paymentMethod === 'k-pay' && data.status !== 'pending' &&
    data.paidAmount === data.finalAmount ? 'accepted' : 'pending';
}
