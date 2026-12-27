export const SEARCH_FRESH_MS = 60_000;
const SEARCH_DELAY_MS = 300;

export function searchSource(name, category = '') {
  return ['search', name.trim(), category];
}

// Only a fresh result for this exact search can bypass the typing delay.
export function scheduleSearch(client, input, activate) {
  const term = input.trim();
  const state = term && client.getQueryState(['catalog', ...searchSource(term)]);
  if (state?.data && !state.isInvalidated && Date.now() - state.dataUpdatedAt < SEARCH_FRESH_MS) {
    activate(term);
    return;
  }

  // Detach even if the user returns to the previous term before the timer fires.
  activate('');
  if (!term) return;

  const timer = setTimeout(() => activate(term), SEARCH_DELAY_MS);
  return () => clearTimeout(timer);
}
