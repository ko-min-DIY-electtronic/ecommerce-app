import { readStock, stockItem, validCode } from './productDetail.mjs';
import { lookupStocks } from './stockLookup.mjs';
import { sameCart } from './liveAddition.mjs';

const subtotal = items => items.reduce((sum, row) => sum + row.quantity * row.price, 0);

function revisedLine(row, result) {
  if (!result?.success && result?.status === 404) return null;
  const product = readStock(result, row.productCode);
  if (product._id !== String(row.id)) throw new Error('Stock ID changed');
  if (!product.onSale || !product.stockQuantity) return null;
  const updated = stockItem(product, Math.min(row.quantity, product.stockQuantity));
  if (!updated) throw new Error('Invalid price or weight');
  if (row.quantity === updated.quantity && row.price === updated.price &&
      row.unitWeight === updated.unitWeight) return row;
  return updated;
}

export async function validateCart(snapshot, lookup, { signal, progress, current = () => true } = {}) {
  const { owner, session, revision, items } = snapshot;
  const active = () => !signal?.aborted && current();
  if (!active() || !snapshot.ready || owner === undefined || !items.length) return { kind: 'stale' };
  const codes = [...new Set(items.map(item => item.productCode))];
  if (!codes.every(validCode)) return { kind: 'unverified' };
  const results = await lookupStocks(codes, lookup, active, { signal, progress });
  if (!active()) return { kind: 'stale' };
  const changes = [];
  const next = [];
  const failures = [];
  for (const before of items) {
    try {
      const after = revisedLine(before, results.get(before.productCode));
      if (after) next.push(after);
      if (before !== after) changes.push({ before, after });
    } catch {
      failures.push(before.name);
    }
  }
  if (failures.length) return { kind: 'unverified', failures };
  if (!changes.length) return { kind: 'unchanged' };
  return {
    kind: 'changed', owner, session, revision, changes, items: next,
    beforeTotal: subtotal(items), afterTotal: subtotal(next),
  };
}

// The buyer approved the displayed quantities, weights and prices, not a
// blanket authorization to apply whatever the next lookup returns.
export function matchesReview(consent, fresh) {
  if (consent?.kind !== 'changed' || fresh.kind !== 'changed' ||
      consent.owner !== fresh.owner || consent.session !== fresh.session ||
      consent.revision !== fresh.revision || consent.changes.length !== fresh.changes.length) return false;
  return fresh.changes.every(({ before, after }, index) => {
    const previous = consent.changes[index];
    return before.id === previous.before.id && ['id', 'name', 'quantity', 'price', 'unitWeight']
      .every(key => after?.[key] === previous.after?.[key]);
  });
}

export async function confirmReview(consent, getCart, lookup, options) {
  const snapshot = getCart();
  if (!sameCart(snapshot, consent)) return { kind: 'stale' };
  const fresh = await validateCart(snapshot, lookup, options);
  if (!sameCart(getCart(), consent) || options.signal?.aborted || !options.current()) return { kind: 'stale' };
  if (!matchesReview(consent, fresh)) return fresh;
  return getCart().applyCartReview(fresh) ? { kind: 'applied', empty: !fresh.items.length } : { kind: 'stale' };
}
