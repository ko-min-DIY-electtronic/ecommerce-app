import api from '../api';

interface LegacyOrderRequest {
  products: Array<{
    stockId: string;
    quantity: number;
  }>;
  address: string;
  deliveryZone: string;
  platform: string;
  paymentMethod: string;
  delivery: {
    totalWeight: number;
    calculatedDeliveryFee: number;
    baseDeliveryFee: number | null;
    additionalWeightCharge: number | null;
  };
  subTotal: number;
  tax: number;
  discount: number;
  finalAmount: number;
  paidAmount: number;
}

export type CreateOrderRequest = LegacyOrderRequest |
  (Pick<LegacyOrderRequest, 'products' | 'address' | 'deliveryZone' | 'platform' | 'paymentMethod'> & {
    policyVersion: 2;
    expectedTotal: number;
    addressId: string;
    attemptId: string;
  });

export interface OrderProduct {
  stockId: string;
  quantity: number;
  name: string;
  productCode: string;
  unitPrice: number;
  unitWeight: number;
  weightUnit: string;
  sale: string;
}

export interface DeliveryInfo {
  city: string;
  township: string;
  totalWeight: number;
  deliveryFee: number | null;
  baseDeliveryFee: number | null;
  additionalWeightCharge: number | null;
}

export interface CreateOrderResponse {
  success: boolean;
  message: string;
  data: {
    orderId: string;
    status: string;
    paymentMethod?: string;
    policyVersion?: number;
    deliveryPaymentType?: string;
    totalAmount?: number;
    finalAmount?: number;
    kpay?: Record<string, string> | null;
    delivery: DeliveryInfo;
    products: OrderProduct[];
    address: string;
  };
}

export const createOrder = async (
  orderData: CreateOrderRequest
): Promise<CreateOrderResponse> => {
  const response = await api.post('/api/v1/order', orderData);
  return response.data;
};

export async function getOrderAttempt(id: string): Promise<CreateOrderResponse> {
  return (await api.get('/api/v1/checkout/attempt/' + encodeURIComponent(id))).data;
}
