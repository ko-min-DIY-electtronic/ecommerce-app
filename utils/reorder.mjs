import { cartItem, unitPrice } from './cartStorage.mjs';
import { canReorder } from './orderHistory.mjs';
import { checkedOrder } from './orderDetail.mjs';

const validText = value => typeof value === 'string' && Boolean(value.trim());

function requestsFor(products) {
  const groups = new Map();
  for (const product of products) {
    const { stockId, productCode, name, quantity } = product ?? {};
    const key = validText(stockId) ? stockId : Symbol();
    const line = groups.get(key) ?? {
      id: stockId, code: productCode, wanted: 0, name: validText(name) ? name : 'ပစ္စည်းအမည် မရှိပါ',
    };
    if (!validText(stockId) || !validText(productCode) || line.code !== productCode ||
        !Number.isSafeInteger(quantity) || quantity <= 0 || !Number.isSafeInteger(line.wanted + quantity)) {
      line.invalid = true;
    } else {
      line.wanted += quantity;
    }
    groups.set(key, line);
  }
  return [...groups.values()];
}

function checkLine(line, result, existing) {
  const skipped = reason => ({ ...line, reason, add: 0 });
  if (line.invalid) return skipped('invalid');
  if (result?.status === 404) return skipped('unavailable');
  const body = result?.data?.data;
  const product = body?.data ?? body;
  if (!result?.success || body?.success === false || !product) return skipped('unknown');
  if (product._id !== line.id || product.productCode !== line.code) return skipped('mismatch');
  const { stockQuantity, onSale, unitWeight, retailUnitPrice, discountPercentage, isDiscounted } = product;
  if (onSale === false || product.isDeleted || stockQuantity === 0) return skipped('unavailable');
  if (onSale !== true || !Number.isSafeInteger(stockQuantity) || stockQuantity < 0 ||
      !Number.isFinite(unitWeight) || unitWeight <= 0 || !Number.isFinite(retailUnitPrice) ||
      !validText(product.name) || (isDiscounted != null && typeof isDiscounted !== 'boolean') ||
      (isDiscounted && (!Number.isFinite(discountPercentage) || discountPercentage < 0 ||
        discountPercentage > 100))) return skipped('invalid');
  const add = Math.min(line.wanted, stockQuantity - existing);
  if (add <= 0) return skipped('limit');
  const addition = cartItem({
    id: line.id, productCode: line.code, name: product.name, unitWeight,
    image: product.images?.[0]?.url || '', wholeSale: product.wholeSale ?? [],
    retailUnitPrice: isDiscounted
      ? retailUnitPrice - retailUnitPrice * (discountPercentage / 100) : retailUnitPrice,
  }, add);
  if (!addition) return skipped('invalid');
  const total = existing + add;
  return { ...line, name: product.name, add, total, price: unitPrice(addition, total), addition };
}

export async function reviewProducts(products, lookup, getCart, current) {
  const requests = requestsFor(products);
  const codes = [...new Set(requests.filter(row => !row.invalid).map(row => row.code))];
  const results = new Map();
  let cursor = 0;
  async function worker() {
    while (current() && cursor < codes.length) {
      const code = codes[cursor++];
      try {
        results.set(code, await lookup(code));
      } catch {
        results.set(code, null);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, codes.length) }, worker));
  if (!current()) return null;
  const { owner, session, revision, items } = getCart();
  const quantities = new Map(items.map(item => [String(item.id), item.quantity]));
  const lines = requests.map(row => checkLine(row, results.get(row.code), quantities.get(row.id) ?? 0));
  const additions = lines.filter(row => row.add).map(row => row.addition);
  return { owner, session, revision, lines, additions };
}

function sameReview(previous, next) {
  if (previous.revision !== next.revision || previous.lines.length !== next.lines.length) return false;
  return next.lines.every((row, index) => {
    const old = previous.lines[index];
    return ['id', 'code', 'name', 'wanted', 'add', 'total', 'price', 'reason']
      .every(key => row[key] === old[key]) && row.addition?.unitWeight === old.addition?.unitWeight;
  });
}

// This controller has no order submission or payment API. Only a matching,
// rechecked review can enter the cart, even when taps arrive before rerender.
export function createReorder({ owner, session, getCart, active, pending, fetchOrder, lookup,
  onOrder, onChange, onAdded }) {
  let state = null;
  function publish(value) {
    state = value;
    onChange(value);
  }
  function valid() {
    const cart = getCart();
    return active() && cart.ready && owner && cart.owner === owner && cart.session === session;
  }
  async function run(id, previous) {
    if (!id || !valid() || state?.loading) return;
    const ticket = { id, loading: true };
    const current = () => state === ticket && valid();
    publish(ticket);
    if (pending()) return publish({ id, error: 'pending' });
    let order;
    try {
      order = checkedOrder(await fetchOrder(id), owner, id);
    } catch {
      if (current()) publish({ id, error: 'read' });
      return;
    }
    if (!current()) return;
    onOrder(order);
    if (!canReorder(order)) return publish({ id, error: 'status' });
    if (!Array.isArray(order.products) || !order.products.length) return publish({ id, error: 'empty' });
    const review = await reviewProducts(order.products, lookup, getCart, current);
    if (!current() || !review) return;
    if (pending()) return publish({ id, error: 'pending' });
    if (!previous || !sameReview(previous, review) || !review.additions.length) {
      return publish({ id, review, changed: Boolean(previous) });
    }
    if (!getCart().applyReorder(review)) return publish({ id, error: 'read' });
    publish(null);
    onAdded(review.additions.length);
  }
  return {
    start: id => !state && run(id),
    cancel: () => publish(null),
    retry: () => state && run(state.id),
    confirm: review => review && state?.review === review && review.additions.length && run(state.id, review),
  };
}
