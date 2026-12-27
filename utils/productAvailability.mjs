const soldOut = {
  label: 'ပစ္စည်းပြတ်နေပါသည်',
  text: 'ပစ္စည်းပြတ်\nနေပါသည်',
};

const salesPaused = {
  label: 'လက်ရှိ ဝယ်ယူမရပါ',
  text: 'လက်ရှိ\nဝယ်ယူမရပါ',
};

// Only describe confirmed catalog data. Purchase checks still use fresh stock.
export function getAvailabilityNotice(stockQuantity, onSale) {
  if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0) return null;
  if (stockQuantity === 0) return soldOut;
  return onSale === false ? salesPaused : null;
}
