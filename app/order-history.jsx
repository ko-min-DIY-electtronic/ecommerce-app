import { Redirect, router } from 'expo-router';
import { useReorder } from '../hooks/useReorder';
import ReorderReview from '../components/ReorderReview';
import HistoryList from '../components/orders/HistoryList';
import { useOrderHistory } from '../hooks/useOrders';

const showDetail = id => router.push(`/order-detail/${id}`);

export default function OrderHistory() {
  const { query, signedIn, session } = useOrderHistory();
  if (!signedIn) return <Redirect href="/auth/login" />;
  return <RegisteredHistory key={session} query={query} />;
}

function RegisteredHistory({ query }) {
  const { state, actions } = useReorder();
  return (
    <HistoryList query={query} onReorder={actions.start} onDetail={showDetail}>
      <ReorderReview state={state} actions={actions} />
    </HistoryList>
  );
}
