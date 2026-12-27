import { useCartStore } from './cartStore';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ContactInfo {
  name: string;
  phoneNumber: string;
}

export interface AddressInfo {
  addressId: string;
  addressType: string;
  city: string;
  township: string;
  fullAddress: string;
  deliveryType: string;
  deliveryZone?: string;
  policyVersion?: 1 | 2;
  deliveryFee?: number;
  additionalWeightCharge?: number;
  checkedAt?: number;
}

export interface OrderItem {
  id: string | number;
  name: string;
  quantity: number;
  weight: number;
  price: number;
}

export interface OrderSummary {
  subtotal: number;
  shippingFee?: number;
  overweightCharge?: number;
  grandTotal: number;
  totalWeight: number;
}

export interface PaymentInfo {
  selectedMethod: string;
  receiptImage: {
    uri: string;
    fileName?: string;
    type?: string;
  } | null;
  paymentDetails: {
    bankName?: string;
    transactionAmount?: string;
    transactionDate?: string;
    transactionNo?: string;
    transferTo?: string;
  };
}

export interface OrderResponse {
  orderId: string;
  status: string;
  totalAmount: number;
  delivery: {
    city: string;
    township: string;
    totalWeight: number;
    deliveryFee: number;
    baseDeliveryFee: number;
    additionalWeightCharge: number;
  };
  products: Array<{
    stockId: string;
    quantity: number;
    name: string;
    productCode: string;
    unitPrice: number;
    unitWeight: number;
    weightUnit: string;
    sale: string;
  }>;
  address: string;
}

export interface CheckoutData {
  // Step 1 Data
  contactInfo: ContactInfo | null;
  addressInfo: AddressInfo | null;

  // Step 2 Data
  cartRevision?: number;
  orderItems: OrderItem[];
  orderSummary: OrderSummary | null;

  // Step 3 Data
  paymentInfo: PaymentInfo | null;

  // Step 4 Data
  orderRevision?: number;
  attempt?: { attemptId?: string; expectedTotal?: number; startedAt: number; method: string };
  orderResponse: OrderResponse | null;
  isCompleted: boolean;
}

interface CheckoutState {
  checkoutData: CheckoutData;

  // Step 1 Actions
  resetDelivery: () => void;
  setContactInfo: (contactInfo: ContactInfo) => void;
  setAddressInfo: (addressInfo: AddressInfo) => void;

  // Step 2 Actions
  setReview: (review: Pick<CheckoutData, 'orderItems' | 'orderSummary'>, revision: number) => void;
  setOrderItems: (items: OrderItem[]) => void;
  setOrderSummary: (summary: OrderSummary) => void;

  // Step 3 Actions
  setPaymentMethod: (method: string) => void;
  setReceiptImage: (image: PaymentInfo['receiptImage']) => void;
  setPaymentDetails: (details: PaymentInfo['paymentDetails']) => void;

  // Step 4 Actions
  beginAttempt: (method: string, revision: number, attemptId?: string) => Promise<boolean>;
  discardAttempt: () => void;
  setOrderResponse: (orderResponse: OrderResponse, revision?: number) => Promise<boolean>;
  completeCheckout: () => void;
  clearCheckoutData: () => void;

  // Utility Actions
  getStepData: (step: number) => any;
}

const initialCheckoutData: CheckoutData = {
  contactInfo: null,
  addressInfo: null,
  orderItems: [],
  orderSummary: null,
  paymentInfo: null,
  orderResponse: null,
  isCompleted: false,
};

// Checkout contains personal fields. Keep it separate from cart storage and
// never hydrate a different account's draft, even on a direct payment link.
let checkoutOwner: string | null = null;
let checkoutSession = 0;
let restored = false;
let lastWrite: Promise<boolean> = Promise.resolve(false);
const checkoutKey = (owner: string) => 'checkout-storage:' + owner;
const checkoutStorage = createJSONStorage<Pick<CheckoutState, 'checkoutData'>>(() => AsyncStorage)!;

export const useCheckoutStore = create<CheckoutState>()(
  persist(
    (set, get) => ({
      checkoutData: initialCheckoutData,

      // Step 1 Actions
      resetDelivery: () => set(({ checkoutData }) => ({
        checkoutData: {
          ...checkoutData, addressInfo: null, orderItems: [], orderSummary: null,
          cartRevision: undefined, paymentInfo: null,
        },
      })),
      setContactInfo: (contactInfo: ContactInfo) =>
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            contactInfo,
          },
        })),

      setAddressInfo: (addressInfo: AddressInfo) =>
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            addressInfo,
          },
        })),

      // Step 2 Actions
      setReview: (review, revision) =>
        set(({ checkoutData }) => ({
          checkoutData: {
            ...checkoutData, ...review, cartRevision: revision, paymentInfo: null,
          },
        })),
      setOrderItems: (orderItems: OrderItem[]) =>
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            orderItems,
            cartRevision: useCartStore.getState().revision,
          },
        })),

      setOrderSummary: (orderSummary: OrderSummary) =>
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            orderSummary,
          },
        })),

      // Step 3 Actions
      setPaymentMethod: (selectedMethod: string) =>
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            paymentInfo: {
              ...state.checkoutData.paymentInfo,
              selectedMethod,
              receiptImage:
                state.checkoutData.paymentInfo?.receiptImage || null,
              paymentDetails:
                state.checkoutData.paymentInfo?.paymentDetails || {},
            },
          },
        })),

      setReceiptImage: (receiptImage: PaymentInfo['receiptImage']) =>
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            paymentInfo: {
              ...state.checkoutData.paymentInfo,
              selectedMethod:
                state.checkoutData.paymentInfo?.selectedMethod || 'prepayment',
              receiptImage,
              paymentDetails:
                state.checkoutData.paymentInfo?.paymentDetails || {},
            },
          },
        })),

      setPaymentDetails: (paymentDetails: PaymentInfo['paymentDetails']) =>
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            paymentInfo: {
              ...state.checkoutData.paymentInfo,
              selectedMethod:
                state.checkoutData.paymentInfo?.selectedMethod || 'prepayment',
              receiptImage:
                state.checkoutData.paymentInfo?.receiptImage || null,
              paymentDetails,
            },
          },
        })),

      // Step 4 Actions
      beginAttempt: async (method, revision, attemptId) => {
        const { checkoutData } = get();
        if (!restored || !checkoutOwner || checkoutOwner !== useCartStore.getState().owner ||
            checkoutData.attempt || checkoutData.orderResponse) return false;
        const attempt = { method, startedAt: Date.now(),
          ...(attemptId && { attemptId, expectedTotal: checkoutData.orderSummary?.grandTotal }),
        };
        set({ checkoutData: { ...checkoutData, attempt, orderRevision: revision } });
        const saved = await lastWrite;
        if (get().checkoutData.attempt !== attempt) return false;
        if (!saved) get().discardAttempt();
        return saved;
      },

      discardAttempt: () => set(({ checkoutData }) => ({
        checkoutData: {
          ...checkoutData, attempt: undefined, orderResponse: null, orderRevision: undefined,
        },
      })),

      setOrderResponse: (orderResponse: OrderResponse, orderRevision) => {
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            orderResponse,
            orderRevision,
          },
        }));
        return lastWrite;
      },

      completeCheckout: () =>
        set((state) => ({
          checkoutData: {
            ...state.checkoutData,
            isCompleted: true,
          },
        })),

      clearCheckoutData: () =>
        set({
          checkoutData: initialCheckoutData,
        }),

      // Utility Actions

      getStepData: (step: number) => {
        const { checkoutData } = get();
        switch (step) {
          case 1:
            return {
              contactInfo: checkoutData.contactInfo,
              addressInfo: checkoutData.addressInfo,
            };
          case 2:
            return {
              orderItems: checkoutData.orderItems,
              orderSummary: checkoutData.orderSummary,
            };
          case 3:
            return {
              paymentInfo: checkoutData.paymentInfo,
            };
          case 4:
            return checkoutData;
          default:
            return null;
        }
      },
    }),
    {
      name: 'checkout-storage',
      skipHydration: true,
      partialize: ({ checkoutData }) => {
        // Only the order reference is needed when returning from a payment app.
        const order = checkoutData.orderResponse;
        const orderResponse = order && {
          orderId: order.orderId, totalAmount: order.totalAmount, status: order.status,
        } as OrderResponse;
        return { checkoutData: { ...checkoutData, orderResponse } };
      },
      storage: {
        ...checkoutStorage,
        setItem: (_key, value) => {
          // beginAttempt must observe the result of its own storage write before POST.
          if (!checkoutOwner || !restored) return;
          try {
            const write = checkoutStorage.setItem(checkoutKey(checkoutOwner), value);
            lastWrite = Promise.resolve(write).then(() => true, () => false);
          } catch {
            lastWrite = Promise.resolve(false);
          }
        },
      },
    }
  )
);

// Clear the view immediately on logout. A pending payment still belongs to
// its original account and must survive a browser round trip or re-login.
export async function switchCheckout(owner: string | null, legacySession = false) {
  const session = ++checkoutSession;
  const previousOwner = checkoutOwner;
  const { orderResponse: previousOrder, attempt } = useCheckoutStore.getState().checkoutData;
  const previousRestored = restored;
  restored = false;
  checkoutOwner = null;
  useCheckoutStore.setState({ checkoutData: initialCheckoutData });
  try {
    if (previousRestored && previousOwner && previousOwner !== owner) {
      // Drop the signed-out user's draft and retain only the pending order reference.
      if (attempt || previousOrder?.orderId) {
        const orderResponse = previousOrder && {
          orderId: previousOrder.orderId, totalAmount: previousOrder.totalAmount,
        } as OrderResponse;
        await checkoutStorage.setItem(checkoutKey(previousOwner), {
          state: { checkoutData: { ...initialCheckoutData, orderResponse, attempt } }, version: 0,
        });
      } else {
        await checkoutStorage.removeItem(checkoutKey(previousOwner));
      }
    }
    if (!owner || session !== checkoutSession) return;
    const saved = await checkoutStorage.getItem(checkoutKey(owner));
    let data = saved?.state?.checkoutData;
    if (!data && legacySession) {
      // Pre-upgrade checkouts have no owner. Only recover the order reference
      // for status lookup, never import an unscoped address or payment draft.
      const legacy = await checkoutStorage.getItem('checkout-storage');
      const order = legacy?.state?.checkoutData?.orderResponse;
      if (order?.orderId) {
        data = { ...initialCheckoutData, orderResponse: { orderId: order.orderId } as OrderResponse };
      }
    }
    if (session !== checkoutSession) return;
    checkoutOwner = owner;
    restored = true;
    if (data && Array.isArray(data.orderItems)) {
      useCheckoutStore.setState({ checkoutData: data });
    }
    if (legacySession) await AsyncStorage.removeItem('checkout-storage');
  } catch {
    if (session === checkoutSession) checkoutOwner = owner;
    console.warn('Could not restore checkout');
  }
}

// Call only after the current order is accepted (or KBZPay confirms it).
// Opening a success route, by itself, is not an order confirmation.
export function finishOrder(orderId: string, session: number) {
  const cart = useCartStore.getState();
  const checkout = useCheckoutStore.getState();
  const { orderResponse, orderRevision } = checkout.checkoutData;
  if (!orderId || !cart.owner || cart.owner !== checkoutOwner || session !== cart.session
    || orderId !== orderResponse?.orderId) return false;
  if (orderRevision === cart.revision) cart.clearCart();
  if (checkout.checkoutData.cartRevision !== undefined &&
      checkout.checkoutData.cartRevision !== orderRevision) {
    // A later checkout has already replaced the draft.
    useCheckoutStore.setState({
      checkoutData: { ...checkout.checkoutData, attempt: undefined, orderResponse: null, orderRevision: undefined },
    });
    return true;
  }
  checkout.clearCheckoutData();
  checkout.completeCheckout();
  return true;
}

export function hasPendingOrder() {
  const { orderResponse, attempt } = useCheckoutStore.getState().checkoutData;
  return Boolean(orderResponse?.orderId || attempt);
}
