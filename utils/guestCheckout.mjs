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

export function guestLocations(zones, city) {
  const cities = new Set();
  const townships = new Set();
  for (const zone of zones) {
    if (![zone?._id, zone?.city, zone?.township].every(v => typeof v === 'string' && v.trim())) continue;
    cities.add(zone.city);
    if (zone.city === city) townships.add(zone.township);
  }
  return { cities: [...cities], townships: [...townships] };
}

export function editGuest(values, field, value) {
  if (field === 'city' && values.city !== value) return { ...values, city: value, township: '' };
  return { ...values, [field]: value };
}

export function validateGuest(values, locations) {
  const errors = {};
  const { name, phone, city, township, fullAddress } = values;
  if (!name.trim() || name.length > 80) errors.name = 'အမည် ဖြည့်သွင်းပေးပါ။';
  if (phone.length > 30 || !guestPhone(phone)) errors.phone = 'ဖုန်းနံပါတ် မှန်ကန်စွာ ဖြည့်ပေးပါ။';
  if (!locations.cities.includes(city)) errors.city = 'ပို့ဆောင်နိုင်သော မြို့ ရွေးချယ်ပေးပါ။';
  else if (!locations.townships.includes(township)) errors.township = 'မြို့နယ် ရွေးချယ်ပေးပါ။';
  if (!fullAddress.trim() || fullAddress.length > 300) errors.fullAddress = 'လိပ်စာအတိအကျ ဖြည့်ပေးပါ။';
  return errors;
}
