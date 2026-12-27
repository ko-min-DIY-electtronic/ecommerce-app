// Use full weight for rate bands, never the rounded label shown to the buyer.
export function reviewCart(items, address) {
  if (!items.length || !address?.deliveryZone) return null;
  const { deliveryFee: shippingFee, additionalWeightCharge: rate } = address;
  if (![shippingFee, rate].every(n => Number.isFinite(n) && n >= 0)) return null;
  let subtotal = 0;
  let totalWeight = 0;
  let correction = 0;
  const orderItems = [];
  for (const { id, name, price, quantity, unitWeight: weight } of items) {
    if (!Number.isSafeInteger(quantity) || quantity <= 0 ||
        !Number.isFinite(weight) || weight < 0 || !Number.isFinite(price) || price < 0) return null;
    subtotal += price * quantity;
    // Compensated sum keeps decimal weights near a whole kg from drifting.
    const addition = weight * quantity - correction;
    const next = totalWeight + addition;
    correction = (next - totalWeight) - addition;
    totalWeight = next;
    orderItems.push({ id, name, price, quantity, weight });
  }
  const steps = Math.max(0, Math.ceil(totalWeight - 2 - Number.EPSILON * totalWeight));
  const overweightCharge = steps * rate;
  const grandTotal = subtotal + shippingFee + overweightCharge;
  if (!Number.isFinite(totalWeight) || totalWeight <= 0 || shippingFee + overweightCharge <= 0 ||
      !Number.isFinite(grandTotal)) return null;
  return {
    orderItems,
    orderSummary: { subtotal, shippingFee, overweightCharge, grandTotal, totalWeight },
  };
}
