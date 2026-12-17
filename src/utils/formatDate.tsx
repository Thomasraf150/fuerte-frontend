/**
 * The app's date display helpers. None of them ever prints "Invalid Date".
 *
 * - formatDate(v)          "November 25, 2026 at 3:04:05 PM" (a timestamp: created_at);
 *                          "-" when missing, `invalid` ("-" by default) when not a date
 * - formatDate(v, 'date')  "Nov 25, 2026" (utils/formatters.ts formatDate)
 * - formatDay(ymd)         "Nov 25, 2026" read as a calendar day, no timezone shift: due dates,
 *                          paid dates and any `Y-m-d` from a DATE column.
 * - Today's date: manilaToday() in utils/sourceTracker.ts, never toISOString() (UTC).
 */
const STYLES = {
  dateTime: { hour: 'numeric', minute: 'numeric', second: 'numeric', hour12: true, year: 'numeric', month: 'long', day: 'numeric' },
  date: { year: 'numeric', month: 'short', day: 'numeric' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

export const formatDate = (
  dateString: string | null | undefined,
  style: keyof typeof STYLES = 'dateTime',
  invalid = '-',
): string => {
  if (!dateString || dateString === 'null' || dateString === 'undefined') return '-';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return invalid;
  return new Intl.DateTimeFormat('en-US', STYLES[style]).format(date);
};

/** "Nov 25, 2026" from "2026-11-25" (or "2026-11-25 00:00:00"); blank when missing or not a date. */
export const formatDay = (ymd: string | null | undefined): string => {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(ymd ?? '').trim());
  if (!match) return '';
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC rolls "2026-02-31" into March: that is not a date anyone wrote.
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return date.toLocaleDateString('en-US', { ...STYLES.date, timeZone: 'UTC' });
};