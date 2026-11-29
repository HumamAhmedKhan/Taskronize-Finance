import React from 'react';
import { Search } from 'lucide-react';

/** Shared class strings so buttons look the same on every page. */
export const btn = {
  primary: 'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-ink-600 text-white text-sm font-medium hover:bg-ink-700 disabled:opacity-60 whitespace-nowrap',
  secondary: 'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-gray-200 bg-white text-gray-800 text-sm font-medium hover:bg-gray-50 disabled:opacity-60 whitespace-nowrap',
  danger: 'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-rose-200 bg-white text-rose-700 text-sm font-medium hover:bg-rose-50 disabled:opacity-60 whitespace-nowrap',
  ghost: 'inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-lg text-gray-700 text-sm font-medium hover:bg-gray-100 whitespace-nowrap',
  icon: 'w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100',
  iconDanger: 'w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50',
};

/** A row of key figures in one bordered strip. Wraps to two columns on narrow screens. */
export const StatStrip: React.FC<{ children: React.ReactNode; cols?: number; className?: string }> = ({ children, cols, className = '' }) => (
  <dl
    className={`grid grid-cols-2 gap-px bg-gray-200 border border-gray-200 rounded-xl overflow-hidden ${cols ? 'md:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]' : 'md:grid-cols-4'} ${className}`}
    style={cols ? ({ ['--cols' as any]: cols } as React.CSSProperties) : undefined}
  >
    {children}
  </dl>
);

type Tone = 'plain' | 'good' | 'bad' | 'muted';
const toneCls: Record<Tone, string> = { plain: 'text-gray-900', good: 'text-emerald-700', bad: 'text-rose-600', muted: 'text-gray-500' };

export const Stat: React.FC<{ label: React.ReactNode; value: React.ReactNode; sub?: React.ReactNode; tone?: Tone; onClick?: () => void }> = ({ label, value, sub, tone = 'plain', onClick }) => {
  const body = (
    <>
      <dt className="text-sm text-gray-500 truncate">{label}</dt>
      <dd className={`text-xl font-semibold tracking-tight mt-0.5 ${toneCls[tone]}`}>{value}</dd>
      {sub && <dd className="text-xs text-gray-500 mt-0.5 truncate">{sub}</dd>}
    </>
  );
  return onClick
    ? <button type="button" onClick={onClick} className="bg-white px-4 py-3 text-left hover:bg-gray-50 min-w-0">{body}</button>
    : <div className="bg-white px-4 py-3 min-w-0">{body}</div>;
};

export const SearchInput: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string; className?: string; onKeyDown?: React.KeyboardEventHandler<HTMLInputElement> }> = ({ value, onChange, placeholder = 'Search', className = '', onKeyDown }) => (
  <label className={`relative flex items-center ${className}`}>
    <Search size={15} className="absolute left-2.5 text-gray-400 pointer-events-none" />
    <span className="sr-only">{placeholder}</span>
    <input
      type="search"
      value={value}
      onChange={e => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      className="w-full h-9 pl-8 pr-3 rounded-lg border border-gray-300 bg-white text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-ink-400 focus:ring-2 focus:ring-ink-100"
    />
  </label>
);

/** Card that holds a toolbar row above a table or list. */
export const Panel: React.FC<{ toolbar?: React.ReactNode; children: React.ReactNode; className?: string }> = ({ toolbar, children, className = '' }) => (
  <section className={`bg-white border border-gray-200 rounded-xl overflow-hidden ${className}`}>
    {toolbar && <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-b border-gray-200">{toolbar}</div>}
    {children}
  </section>
);

/** Segmented control for switching between a few views or filters. */
export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[] }) {
  return (
    <div role="tablist" className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-gray-100">
      {options.map(o => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-8 px-3 rounded-md text-sm whitespace-nowrap ${value === o.value ? 'bg-white text-gray-900 font-medium shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
