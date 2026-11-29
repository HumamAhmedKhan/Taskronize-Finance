import React from 'react';
import { ArrowUp, ArrowDown, ChevronsUpDown } from 'lucide-react';
import { SortDir } from '../utils/useSort';
import { labelCase } from '../utils/labelCase';

interface SortHeaderProps {
  label: React.ReactNode;
  sortKey: string;
  activeKey: string | null;
  dir: SortDir | null;
  onSort: (key: string) => void;
  className?: string;
  align?: 'left' | 'right' | 'center';
}

/** A <th> whose label is a button that sorts the table by this column. */
const SortHeader: React.FC<SortHeaderProps> = ({ label, sortKey, activeKey, dir, onSort, className = '', align = 'left' }) => {
  const active = activeKey === sortKey;
  const justify = align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start';
  return (
    <th className={className} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(sortKey)} className={`inline-flex w-full items-center gap-1 ${justify} [text-transform:inherit] [letter-spacing:inherit] hover:text-gray-700 ${active ? 'text-gray-800' : ''}`}>
        {typeof label === 'string' ? labelCase(label) : label}
        {active ? (dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ChevronsUpDown size={12} className="opacity-40" />}
      </button>
    </th>
  );
};

export default SortHeader;
