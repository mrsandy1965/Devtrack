/** Calendar days as YYYY-MM-DD strings, so streaks follow the user's clock and not the server's. */
export const dayIn = (timezone: string, date: Date = new Date()): string => {
  const format = (tz: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  try { return format(timezone); } catch { return format('UTC'); }
};

export const hourIn = (timezone: string, date: Date = new Date()): number => {
  const format = (tz: string) =>
    Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(date));
  try { return format(timezone); } catch { return format('UTC'); }
};

export const addDays = (day: string, n: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Monday of the week the day falls in. */
export const weekOf = (day: string): string => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export const isTimezone = (tz: string): boolean => {
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
};

/**
 * Consecutive periods logged. The current streak survives until the period after
 * the last log has fully passed, so it doesn't read 0 before today's log.
 */
export const streaks = (days: string[], recurrence: 'daily' | 'weekly', today: string): { current: number; longest: number } => {
  const weekly = recurrence === 'weekly';
  const step = weekly ? 7 : 1;
  const periods = [...new Set(weekly ? days.map(weekOf) : days)].sort();
  let run = 0;
  let longest = 0;
  periods.forEach((p, i) => {
    run = i > 0 && addDays(periods[i - 1], step) === p ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  const now = weekly ? weekOf(today) : today;
  const last = periods[periods.length - 1];
  return { current: last && last >= addDays(now, -step) ? run : 0, longest };
};
