export interface GridRow<T> {
  key: string;
  first: T;
  second?: T;
  fullWidth: boolean;
}

/** Group cards into virtualized rows while keeping an optional leading feature. */
export function createGridRows<T extends { id: number | string }>(
  items: readonly T[],
  firstFullWidth = false
): GridRow<T>[] {
  const rows: GridRow<T>[] = [];
  for (let index = 0; index < items.length; ) {
    const fullWidth = firstFullWidth && index === 0;
    const first = items[index];
    rows.push({
      key: String(first.id),
      first,
      second: fullWidth ? undefined : items[index + 1],
      fullWidth,
    });
    index += fullWidth ? 1 : 2;
  }
  return rows;
}
