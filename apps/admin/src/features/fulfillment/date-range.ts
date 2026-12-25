/**
 * Beijing (Asia/Shanghai) currently has a fixed UTC+8 offset and no DST, which
 * matches the display formatter used across the console. Converting the picked
 * calendar day explicitly keeps the filter stable even when the operator's
 * browser runs in another timezone.
 */
const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Structural shape of an Ant Design DatePicker day, without importing dayjs. */
export interface CalendarDay {
  year(): number;
  month(): number;
  date(): number;
}

export interface UtcDayRange {
  /** Inclusive UTC epoch milliseconds for 00:00:00.000 Beijing time. */
  start: number;
  /** Inclusive UTC epoch milliseconds for 23:59:59.999 Beijing time. */
  end: number;
}

export function beijingDayRange(day: CalendarDay): UtcDayRange {
  const start = Date.UTC(day.year(), day.month(), day.date()) - BEIJING_OFFSET_MS;
  return { start, end: start + DAY_MS - 1 };
}

/** A calendar date as `YYYY-MM-DD`; invalid or impossible dates are ignored. */
export function calendarDayFromIsoDate(value: string): CalendarDay | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, date));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== date
  ) {
    return null;
  }
  return { year: () => year, month: () => month - 1, date: () => date };
}

/** Convert the panel's plain date strings to the URL/API epoch bounds. */
export function beijingRangeBounds(range: {
  start?: string;
  end?: string;
}): { start: number | null; end: number | null } {
  const startDay = range.start ? calendarDayFromIsoDate(range.start) : null;
  const endDay = range.end ? calendarDayFromIsoDate(range.end) : null;
  return {
    start: startDay ? beijingDayRange(startDay).start : null,
    end: endDay ? beijingDayRange(endDay).end : null,
  };
}

/** Render an epoch bound back to the Beijing calendar day shown by the filter. */
export function beijingIsoDate(epochMs: number): string {
  return new Date(epochMs + BEIJING_OFFSET_MS).toISOString().slice(0, 10);
}
