const nonempty = value => typeof value === 'string' && Boolean(value.trim());

export function addressQuery(owner, session, fetchAddresses) {
  return {
    queryKey: ['addresses', owner, session],
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      const { success, data } = await fetchAddresses();
      const rows = Array.isArray(data) ? data : data?.userAddressInfo;
      if (!success || !Array.isArray(rows) ||
        !rows.every(row => row && [row._id, row.address, row.city, row.township].every(nonempty))) {
        throw new Error('Invalid address list');
      }
      return rows;
    },
  };
}

export function matchesAddress(info, address) {
  return Boolean(info && address && info.addressId === address._id &&
    info.city === address.city && info.township === address.township &&
    info.fullAddress === address.address);
}

const validRate = value => Number.isFinite(value) && value >= 0;
const available = row => row && row.reachable !== false && !row.deletedAt;

// New matchers include rates. Older versions return only the zone ID.
export async function resolveDelivery(address, match, list) {
  const response = await match(address.city, address.township);
  const zone = response?.data?.deliveryZone;
  if (!response?.success || !nonempty(zone)) throw new Error('Zone unavailable');
  let row = response.data.rates;
  if (row && (!available(row) || (row._id && row._id !== zone))) {
    throw new Error('Zone mismatch');
  }
  if (response.data.policyVersion === 2) {
    if (row?.reachable !== true || row._id !== zone || row.city !== address.city.trim() ||
        row.township !== address.township.trim()) throw new Error('Zone unavailable');
    return { deliveryZone: zone, policyVersion: 2, checkedAt: Date.now() };
  }
  if (row?.deliveryFee == null || row?.additionalWeightCharge == null) {
    const fallback = await list();
    row = fallback?.status === 'success' && fallback.data?.find(item => item?._id === zone);
  }
  if (!available(row) || !validRate(row.deliveryFee) || !validRate(row.additionalWeightCharge)) {
    throw new Error('Delivery rates unavailable');
  }
  return {
    deliveryZone: zone,
    ...(response.data.policyVersion === 1 && { policyVersion: 1 }),
    deliveryFee: row.deliveryFee,
    additionalWeightCharge: row.additionalWeightCharge,
    checkedAt: Date.now(),
  };
}
