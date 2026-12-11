import { toLocalDateString } from '../utils/dates';

import React from 'react';

interface DateShortcutsProps {
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  onShortcutSelect: (start: string, end: string) => void;
}

export const DateShortcuts: React.FC<DateShortcutsProps> = ({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onShortcutSelect
}) => {
  const getDateString = (date: Date) => toLocalDateString(date);

  const shortcuts = [
    { label: 'Today', getRange: () => { const t = getDateString(new Date()); return [t, t]; } },
    { label: 'This week', getRange: () => { const now = new Date(); const d = now.getDay(); const s = new Date(now); s.setDate(now.getDate() - d); return [getDateString(s), getDateString(now)]; } },
    { label: 'This month', getRange: () => { const now = new Date(); const s = new Date(now.getFullYear(), now.getMonth(), 1); return [getDateString(s), getDateString(now)]; } },
    { label: 'Last month', getRange: () => { const now = new Date(); const s = new Date(now.getFullYear(), now.getMonth() - 1, 1); const e = new Date(now.getFullYear(), now.getMonth(), 0); return [getDateString(s), getDateString(e)]; } },
    { label: 'All time', getRange: () => ['2020-01-01', '2099-12-31'] }
  ];

  return (
    <div className="space-y-3 min-w-[240px]">
      <div className="grid grid-cols-2 gap-1.5">
        {shortcuts.map(shortcut => {
          const [start, end] = shortcut.getRange();
          const isActive = startDate === start && endDate === end;
          return (
            <button
              key={shortcut.label}
              onClick={() => onShortcutSelect(start, end)}
              aria-pressed={isActive}
              className={`h-8 px-3 text-sm text-left rounded-lg ${
                isActive ? 'bg-ink-600 text-white font-medium' : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {shortcut.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 pt-3 border-t border-gray-100">
        <div>
          <label className="block text-xs text-gray-500 mb-1">From</label>
          <input
            type="date"
            value={startDate}
            onChange={e => onStartDateChange(e.target.value)}
            className="w-full h-9 px-2 bg-white border border-gray-300 rounded-lg text-sm focus:border-ink-400 focus:ring-2 focus:ring-ink-100 outline-none"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">To</label>
          <input
            type="date"
            value={endDate}
            onChange={e => onEndDateChange(e.target.value)}
            className="w-full h-9 px-2 bg-white border border-gray-300 rounded-lg text-sm focus:border-ink-400 focus:ring-2 focus:ring-ink-100 outline-none"
          />
        </div>
      </div>
    </div>
  );
};
