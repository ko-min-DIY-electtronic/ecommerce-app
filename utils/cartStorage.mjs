const KEY = 'cart-storage';
const VERSION = 1;

export function unitPrice(item, quantity) {
  if (quantity === 0) return 0;
  let price = item.retailUnitPrice;
  let threshold = 0;
  if (quantity > 1) {
    for (const tier of item.wholeSale ?? []) {
      if (tier.wholeSaleQuantity <= quantity && tier.wholeSaleQuantity > threshold) {
        threshold = tier.wholeSaleQuantity;
        price = tier.wholeSaleUnitPrice;
      }
    }
  }
  return price;
}

const amount = value => Number.isFinite(value) && value >= 0;
const count = value => Number.isSafeInteger(value) && value > 0;

// Keep only the fields needed for the cart, price tiers and delivery calculation.
export function cartItem(item, quantity) {
  if (!item || !count(quantity) || typeof item.name !== 'string') return null;
  const { id, name, productCode, image = '', unitWeight = 0, wholeSale = [] } = item;
  const retailUnitPrice = item.retailUnitPrice ?? item.price;
  if (!(typeof id === 'string' ? id.trim() : Number.isSafeInteger(id))
    || !amount(retailUnitPrice) || !amount(unitWeight) || typeof image !== 'string'
    || !Array.isArray(wholeSale) || wholeSale.some(tier =>
      !count(tier?.wholeSaleQuantity) || !amount(tier.wholeSaleUnitPrice))) return null;

  const result = {
    id, name, image, quantity, unitWeight, retailUnitPrice,
    productCode: typeof productCode === 'string' ? productCode : String(id),
    wholeSale: wholeSale.map(({ wholeSaleQuantity, wholeSaleUnitPrice }) =>
      ({ wholeSaleQuantity, wholeSaleUnitPrice })),
  };
  return { ...result, price: unitPrice(result, quantity) };
}

function decode(raw, owner) {
  const cart = JSON.parse(raw);
  if (cart?.version !== VERSION || cart.owner !== owner || !count(cart.revision)
    || !Array.isArray(cart.items)) return null;
  const items = cart.items.map(item => cartItem(item, item?.quantity));
  if (items.includes(null) || new Set(items.map(item => String(item.id))).size !== items.length) {
    return null;
  }
  return { items, revision: cart.revision };
}

export function createCartStorage(storage) {
  // A deletion must run after any in-flight write. Superseded snapshots that
  // haven't started yet can be skipped, especially during rapid quantity edits.
  let tail = Promise.resolve();
  let latest = 0;
  function save(owner, revision, items) {
    const ticket = ++latest;
    tail = tail.then(async () => {
      if (ticket !== latest && items.length) return;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          if (items.length === 0) await storage.removeItem(KEY);
          else await storage.setItem(KEY, JSON.stringify({ version: VERSION, owner, revision, items }));
          return;
        } catch {
          if (attempt) console.warn('Cart storage unavailable');
        }
      }
    });
    return tail;
  }
  async function load(owner) {
    await tail;
    let raw;
    try {
      raw = await storage.getItem(KEY);
    } catch {
      console.warn('Could not read cart storage');
      return null;
    }
    if (!raw) return null;
    try {
      return decode(raw, owner);
    } catch {
      return null;
    }
  }
  return { load, save, flush: () => tail };
}
