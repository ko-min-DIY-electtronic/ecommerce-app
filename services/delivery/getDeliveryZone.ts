import api from '../api';

export async function getDeliveryZone(city: string, township: string) {
  const policy = (await api.get('/api/v1/checkout/policy')).data;
  const { mode, policyVersion } = policy?.data ?? {};
  if (!policy?.success || !((mode === 'legacy' && policyVersion === 1) ||
      (mode === 'pay_to_courier' && policyVersion === 2))) {
    throw new Error('Checkout policy unavailable');
  }
  try {
    const { data } = await api.get('/api/v1/delivery/matcher', { params: { city, township } });
    const rates = data?.data;
    const deliveryZone = rates?._id ?? rates?.deliveryZone ?? data?.deliveryZone;
    if (!(data?.status === 'success' || data?.success === true) || !deliveryZone) {
      throw new Error('Invalid delivery response');
    }
    return { success: true, data: { deliveryZone, rates, policyVersion } };
  } catch (error: any) {
    if (error.response?.status === 404) throw new Error('Zone unavailable');
    throw error;
  }
}
