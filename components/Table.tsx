import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown, Database } from 'lucide-react';
import { useSort, SortValue } from '../utils/useSort';

interface Column<T> {
  header: string;
  accessor?: keyof T;
  /** `index` is the row's position as displayed (after sorting), e.g. for a row-number column. */
  render?: (row: T, index: number) => React.ReactNode;
  sortable?: boolean;
  /** Value to sort this column by. Giving it makes the column sortable (click the header). */
  sortValue?: (row: T) => SortValue;
  className?: string;
}

interface TableProps<T> {
  data: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
  selectable?: boolean;
  onSelectionChange?: (selectedIds: (string | number)[]) => void;
  /** Controlled selection. When given, the parent owns which rows are ticked (rows hidden by a filter can stay ticked). */
  selectedIds?: (string | number)[];
}

function Table<T>({ 
  data, 
  columns, 
  rowKey, 
  onRowClick, 
  emptyMessage = 'No records found',
  selectable = false,
  onSelectionChange,
  selectedIds: controlledSelectedIds
}: TableProps<T>) {
  const [internalSelectedIds, setInternalSelectedIds] = useState<(string | number)[]>([]);
  const selectedIds = controlledSelectedIds ?? internalSelectedIds;
  const setSelectedIds = (ids: (string | number)[]) => { if (!controlledSelectedIds) setInternalSelectedIds(ids); };
  // Last row clicked without Shift: the anchor for Shift+click range selection.
  const [anchorId, setAnchorId] = useState<string | number | null>(null);

  // A column sorts by its sortValue, or by its accessor when marked sortable.
  const sortGetters: Record<string, (row: T) => SortValue> = {};
  columns.forEach((c, idx) => {
    if (c.sortValue) sortGetters[String(idx)] = c.sortValue;
    else if (c.sortable && c.accessor) sortGetters[String(idx)] = (row) => row[c.accessor!] as unknown as SortValue;
  });
  const { sorted: sortedData, sortKey, sortDir, toggle: handleSort } = useSort(data, sortGetters);

  // Select-all works on the rows currently shown; ticked rows hidden by a filter are kept.
  const visibleIds = data.map(row => rowKey(row));
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id));
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    const ids = e.target.checked
      ? [...selectedIds, ...visibleIds.filter(id => !selectedIds.includes(id))]
      : selectedIds.filter(id => !visibleIds.includes(id));
    setSelectedIds(ids);
    onSelectionChange?.(ids);
  };

  // Shift+click ticks (or unticks) every row between the last clicked row and this one, in the order shown.
  const handleSelectRow = (id: string | number, shiftKey = false) => {
    const turnOn = !selectedIds.includes(id);
    const order = sortedData.map(row => rowKey(row));
    const from = anchorId !== null ? order.indexOf(anchorId) : -1;
    const to = order.indexOf(id);
    const range = shiftKey && from >= 0 && to >= 0
      ? order.slice(Math.min(from, to), Math.max(from, to) + 1)
      : [id];
    const newSelected = turnOn
      ? [...selectedIds, ...range.filter(r => !selectedIds.includes(r))]
      : selectedIds.filter(i => !range.includes(i));
    setAnchorId(id);
    setSelectedIds(newSelected);
    onSelectionChange?.(newSelected);
  };


  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-gray-50 rounded-[32px] border-2 border-dashed border-gray-200">
        <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-4">
          <Database className="text-gray-300" size={32} />
        </div>
        <p className="text-gray-500 font-semibold">{emptyMessage}</p>
      </div>
    );
  }

  // Mobile card layout: pick a title column, an amount column and an actions column by header name.
  // Works for every table in the app without per-view configuration.
  const headerOf = (c: Column<T>) => (c.header || '').toUpperCase();
  const actionsIdx = columns.findIndex(c => /ACTION/.test(headerOf(c)));
  const titleIdx = (() => {
    const i = columns.findIndex((c, idx) => idx !== actionsIdx && /PROJECT NAME|CLIENT|RECIPIENT|DESCRIPTION|NAME|PROJECT|MEMBER/.test(headerOf(c)));
    return i >= 0 ? i : (columns.length > 1 ? 1 : 0);
  })();
  const amountIdx = columns.findIndex((c, idx) => idx !== titleIdx && idx !== actionsIdx && /VALUE|GROSS|AMOUNT|TOTAL|ALLOCATION/.test(headerOf(c)));
  const detailCols = columns
    .map((c, idx) => ({ c, idx }))
    .filter(({ idx }) => idx !== titleIdx && idx !== amountIdx && idx !== actionsIdx);
  const renderCell = (col: Column<T>, row: T, index: number) => col.render ? col.render(row, index) : String(row[col.accessor as keyof T] || '');

  return (
    <div className="w-full bg-white rounded-[24px] overflow-hidden">
      {/* Mobile: cards */}
      <ul className="md:hidden divide-y divide-gray-100">
        {sortedData.map((row, rowIdx) => {
          const id = rowKey(row);
          const isSelected = selectedIds.includes(id);
          return (
            <li
              key={id}
              className={`flex gap-3 px-4 py-4 ${onRowClick ? 'cursor-pointer active:bg-gray-50' : ''} ${isSelected ? 'bg-gray-50' : ''}`}
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.tagName !== 'INPUT' && target.tagName !== 'BUTTON' && !target.closest('button') && !target.closest('a')) {
                  onRowClick?.(row);
                }
              }}
            >
              {selectable && (
                <input
                  type="checkbox"
                  aria-label="Select row"
                  className="w-5 h-5 mt-0.5 shrink-0 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                  checked={isSelected}
                  onMouseDown={(e) => { if (e.shiftKey) e.preventDefault(); /* stop Shift from highlighting text */ }}
                  onClick={(e) => handleSelectRow(id, e.shiftKey)}
                  onChange={() => {}}
                />
              )}
              <div className="flex-1 min-w-0 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 text-[15px] leading-snug break-words">{renderCell(columns[titleIdx], row, rowIdx)}</div>
                  {amountIdx >= 0 && <div className="shrink-0 text-right text-[15px]">{renderCell(columns[amountIdx], row, rowIdx)}</div>}
                </div>
                {detailCols.length > 0 && (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                    {detailCols.map(({ c, idx }) => (
                      <div key={idx} className="min-w-0">
                        <dt className="text-[10px] font-medium uppercase tracking-wider text-gray-500">{c.header}</dt>
                        <dd className="text-[13px] text-gray-900 break-words [&_*]:text-left">{renderCell(c, row, rowIdx)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {actionsIdx >= 0 && (
                  <div className="flex justify-end -mr-2 -mb-1">{renderCell(columns[actionsIdx], row, rowIdx)}</div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Desktop: table (unchanged) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50/30">
              {selectable && (
                <th className="px-6 py-4 w-12">
                  <input 
                    type="checkbox" 
                    className="w-4 h-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900 cursor-pointer"
                    onChange={handleSelectAll}
                    checked={allVisibleSelected}
                  />
                </th>
              )}
              {columns.map((col, idx) => {
                const key = String(idx);
                const canSort = !!sortGetters[key];
                const active = sortKey === key;
                return (
                  <th
                    key={idx}
                    className={`px-4 py-4 text-[10px] font-extrabold text-gray-400 uppercase tracking-widest ${col.className || ''}`}
                    aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    {canSort ? (
                      <button type="button" onClick={() => handleSort(key)} className={`flex items-center gap-1.5 [text-transform:inherit] [letter-spacing:inherit] hover:text-gray-700 transition-colors ${active ? 'text-gray-800' : ''}`}>
                        {col.header}
                        {active ? (sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ChevronsUpDown size={12} className="opacity-40" />}
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">{col.header}</div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {sortedData.map((row, rowIdx) => {
              const id = rowKey(row);
              const isSelected = selectedIds.includes(id);
              return (
                <tr
                  key={id}
                  className={`group transition-all hover:bg-gray-50/50 ${onRowClick ? 'cursor-pointer' : ''} ${isSelected ? 'bg-gray-50' : ''}`}
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    if (target.tagName !== 'INPUT' && target.tagName !== 'BUTTON' && !target.closest('button')) {
                      onRowClick?.(row);
                    }
                  }}
                >
                  {selectable && (
                    <td className="px-6 py-5">
                      <input 
                        type="checkbox" 
                        className="w-4 h-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900 cursor-pointer"
                        checked={isSelected}
                        onMouseDown={(e) => { if (e.shiftKey) e.preventDefault(); /* stop Shift from highlighting text */ }}
                  onClick={(e) => handleSelectRow(id, e.shiftKey)}
                  onChange={() => {}}
                      />
                    </td>
                  )}
                  {columns.map((col, idx) => (
                    <td key={idx} className={`px-4 py-5 text-sm font-semibold text-gray-900 ${col.className || ''}`}>
                      {col.render ? col.render(row, rowIdx) : String(row[col.accessor as keyof T] || '')}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Table;