export const DEFAULT_TIMEZONE = "Asia/Riyadh";
/** Timezone used to display and filter order dates (timestamps are stored in UTC). */
export const DISPLAY_TIMEZONE = process.env.NEXT_PUBLIC_DISPLAY_TIMEZONE || DEFAULT_TIMEZONE;

/** Offset (minutes) of `timeZone` from UTC at the given instant. */
function tzOffsetMinutes(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** The UTC instant at which calendar day `yyyy-mm-dd` starts in `timeZone`. */
export function zonedDayStartUtc(day: string, timeZone: string) {
  const [y, m, d] = day.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d));
  const offset = tzOffsetMinutes(guess, timeZone);
  const result = new Date(guess.getTime() - offset * 60000);
  // Re-check once in case the offset differs at the resulting instant (DST boundaries).
  const offset2 = tzOffsetMinutes(result, timeZone);
  return offset2 === offset ? result : new Date(guess.getTime() - offset2 * 60000);
}

/** Inclusive [from, to] calendar-day range in `timeZone` -> half-open UTC range. */
export function zonedRangeToUtc(from: string | undefined, to: string | undefined, timeZone: string) {
  const gte = from ? zonedDayStartUtc(from, timeZone) : undefined;
  let lt: Date | undefined;
  if (to) {
    const [y, m, d] = to.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
    lt = zonedDayStartUtc(next, timeZone);
  }
  return { gte, lt };
}

/** Calendar day (yyyy-mm-dd) of an instant in `timeZone`. */
export function zonedDay(date: Date | string, timeZone = DISPLAY_TIMEZONE) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(date));
}

/** Adds whole days to a yyyy-mm-dd calendar day. */
export function addDays(day: string, days: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function formatDate(iso: string | Date, locale: string, timeZone = DISPLAY_TIMEZONE) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en-GB", { timeZone, year: "numeric", month: "short", day: "numeric" }).format(new Date(iso));
}

export function formatDateTime(iso: string | Date, locale: string, timeZone = DISPLAY_TIMEZONE) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en-GB", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
