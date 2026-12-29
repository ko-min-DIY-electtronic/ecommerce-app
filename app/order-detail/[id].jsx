import { Redirect, router, useLocalSearchParams } from 'expo-router';
import OrderDetailView from '../../components/orders/OrderDetailView';
import { useOrderDetail } from '../../hooks/useOrders';
import { useCheckoutStore } from '../../store/checkoutStore';
import { useCartStore } from '../../store/cartStore';
import { paymentInfo } from '../../utils/orderDetail.mjs';

export default function OrderDetail() {
  const { id } = useLocalSearchParams();
  const { query, signedIn, valid, owner, session } = useOrderDetail(id);
  const draft = useCheckoutStore(state => state.checkoutData);
  if (!signedIn) return <Redirect href="/auth/login" />;
  const order = query.data;
  const payment = order && paymentInfo(order, owner, draft);
  const checkPayment = () => {
    const cart = useCartStore.getState();
    if (cart.session === session && cart.owner === owner &&
        paymentInfo(order, owner, useCheckoutStore.getState().checkoutData).canCheck) {
      router.push('/payment_result');
    }
  };
  return <OrderDetailView id={id} valid={valid} query={query} payment={payment} checkPayment={checkPayment} />;
}
