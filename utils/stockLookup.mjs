// Limit stock reads for both checkout and reorder, preserving input identity.
export async function lookupStocks(codes, lookup, current, { signal, progress } = {}) {
  const results = new Map();
  let cursor = 0;
  async function worker() {
    while (current() && cursor < codes.length) {
      const code = codes[cursor++];
      try {
        results.set(code, await lookup(code, { signal }));
      } catch {
        results.set(code, null);
      }
      if (current()) progress?.(results.size, codes.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, codes.length) }, worker));
  return results;
}
