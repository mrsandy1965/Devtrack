/** Today and other days as YYYY-MM-DD on the user's own clock. toISOString would give the UTC day. */
export const localDay = (date: Date = new Date()): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const shiftDays = (n: number): Date => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

/** Shows a stored date-only value as that date everywhere, whatever the reader's time zone. */
export const showDay = (value: string, withYear = false): string =>
  new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC', ...(withYear && { year: 'numeric' }) });

export const isPast = (value: string): boolean => value.slice(0, 10) < localDay();
