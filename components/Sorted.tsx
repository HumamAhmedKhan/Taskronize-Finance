import React from 'react';
import SortHeader from './SortHeader';
import { useSort, SortValue } from '../utils/useSort';

interface SortedProps<T> {
  rows: T[];
  /** Column key → value to sort by. */
  by: Record<string, (row: T) => SortValue>;
  children: (s: {
    rows: T[];
    /** A sortable <th> for column `key`. */
    th: (key: string, label: React.ReactNode, className?: string, align?: 'left' | 'right' | 'center') => React.ReactNode;
  }) => React.ReactNode;
}

/**
 * Adds click-to-sort to a hand-built table. Holds the sort state itself, so it can be used
 * anywhere in a page (including inside conditional branches) without breaking React's hook rules.
 */
function Sorted<T>({ rows, by, children }: SortedProps<T>) {
  const { sorted, sortKey, sortDir, toggle } = useSort(rows, by);
  const th = (key: string, label: React.ReactNode, className = '', align: 'left' | 'right' | 'center' = 'left') => (
    <SortHeader key={key} label={label} sortKey={key} activeKey={sortKey} dir={sortDir} onSort={toggle} className={className} align={align} />
  );
  return <>{children({ rows: sorted, th })}</>;
}

export default Sorted;
