// Date-only helpers that use the browser's LOCAL calendar day.
// Never use `date.toISOString().split('T')[0]` for a date-only value: that is the UTC day,
// which is a different day for users east or west of UTC (e.g. Pakistan, US).

/** YYYY-MM-DD for the given date in local time (defaults to today). */
export const toLocalDateString = (d: Date = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/** Today as YYYY-MM-DD in local time. */
export const todayLocal = (): string => toLocalDateString(new Date());

/** Parse a YYYY-MM-DD string as LOCAL midnight (new Date('YYYY-MM-DD') parses as UTC). */
export const parseLocalDate = (s: string): Date => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

/** Display a YYYY-MM-DD string with toLocaleDateString without shifting the day. */
export const formatLocalDate = (s: string | null | undefined, opts?: Intl.DateTimeFormatOptions): string =>
  s ? parseLocalDate(s).toLocaleDateString(undefined, opts) : '';
