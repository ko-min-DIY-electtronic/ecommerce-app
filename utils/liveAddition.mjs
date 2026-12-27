import { unitPrice } from './cartStorage.mjs';
import { readStock, stockItem, validCode } from './productDetail.mjs';

export function sameCart(cart, snapshot) {
  return cart.ready && cart.owner === snapshot.owner && cart.session === snapshot.session &&
    cart.revision === snapshot.revision;
}

function matches(a, b) {
  return a.quantity === b.quantity && a.price === b.price && a.unitWeight === b.unitWeight;
}

// Each accepted gesture and each confirmation performs its own uncached GET.
// Only the originating cart revision can accept the result, including for guests.
export function createAddition({ getCart, lookup, confirm, refreshed }) {
  let running;
  async function add(source, count) {
    if (running) return 'busy';
    const cart = getCart();
    if (!cart.ready || !Number.isSafeInteger(count) || count <= 0 || !validCode(source?.productCode)) return 'invalid';
    const fromDetail = source._id != null;
    const id = fromDetail ? source._id : source.id;
    const original = cart.items.find(item => String(item.id) === String(id));
    if ((!fromDetail && original !== source) || (original && original.productCode !== source.productCode) ||
        cart.items.some(item => item.productCode === source.productCode && String(item.id) !== String(id))) return 'stale';
    const existing = original?.quantity ?? 0;
    const wanted = existing + count;
    const shown = fromDetail ? stockItem(source, 1) : source;
    const controller = new AbortController();
    running = controller;
    const current = () => running === controller && sameCart(getCart(), cart);
    let previous;
    try {
      while (current()) {
        const code = source.productCode;
        const product = readStock(await lookup(code, { signal: controller.signal }), code);
        if (!current()) return 'stale';
        if (product._id !== String(id)) return 'invalid';
        refreshed?.(product);
        if (!product.onSale || product.stockQuantity <= existing) return 'limit';
        const quantity = Math.min(wanted, product.stockQuantity);
        const next = stockItem(product, quantity);
        if (!next) return 'invalid';
        const basis = previous ?? (shown && { ...shown, quantity: wanted, price: unitPrice(shown, wanted) });
        const repriced = original && (unitPrice(next, existing) !== original.price ||
          next.unitWeight !== original.unitWeight);
        if (!basis || !matches(next, basis) || (!previous && repriced)) {
          if (!await confirm({ next, existing, wanted, original, basis })) return 'cancelled';
          previous = next;
          continue;
        }
        const items = original ? cart.items.map(item => item === original ? next : item) : [...cart.items, next];
        return current() && getCart().applyCartReview({ ...cart, items }) ? 'added' : 'stale';
      }
      return 'stale';
    } catch (error) {
      if (!current()) return 'stale';
      return error?.kind === 'missing' ? 'missing' : 'retry';
    } finally {
      if (running === controller) running = null;
    }
  }
  return { add, cancel() { running?.abort(); running = null; } };
}
