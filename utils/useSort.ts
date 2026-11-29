import { useState } from 'react';

export type SortDir = 'asc' | 'desc';
export type SortValue = string | number | null | undefined;

/** Compare two sort values: numbers numerically, text case-insensitively; empty values always go last. */
export const compareSortValues = (a: SortValue, b: SortValue, dir: SortDir) => {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  const c = typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
  return dir === 'asc' ? c : -c;
};

/**
 * Click-to-sort state shared by every table: first click ascending, second descending, third back to the original order.
 * `getters` maps a column key to the value to sort that column by.
 */
export function useSort<T>(rows: T[], getters: Record<string, (row: T) => SortValue>) {
  const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(null);
  const toggle = (key: string) => setSort(prev =>
    !prev || prev.key !== key ? { key, dir: 'asc' } : prev.dir === 'asc' ? { key, dir: 'desc' } : null);
  // Recomputed every render so values that depend on other page data (e.g. paid amounts) stay current.
  const get = sort ? getters[sort.key] : undefined;
  const sorted = !sort || !get ? rows
    // Stable sort: rows with equal values keep their original order.
    : rows.map((row, i) => ({ row, i, v: get(row) }))
        .sort((a, b) => compareSortValues(a.v, b.v, sort.dir) || a.i - b.i)
        .map(x => x.row);
  return { sorted, sortKey: sort?.key ?? null, sortDir: sort?.dir ?? null, toggle };
}
