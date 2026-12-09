/**
 * Date-filter helpers, shared by the browser and the API.
 *
 * The dashboard shows dates in Indian Standard Time (IST, UTC+05:30, no daylight
 * saving). So "2026-03-05" in the date filter means the whole calendar day of
 * 5 March in IST: from 00:00:00.000 IST up to (not including) 00:00:00.000 IST on 6 March.
 * Both the start date and the end date are INCLUSIVE.
 */

export const IST_OFFSET = "+05:30";
export const MIN_FILTER_YEAR = 1970;
export const MAX_FILTER_YEAR = 2100;
export const MIN_FILTER_DATE = `${MIN_FILTER_YEAR}-01-01`;
export const MAX_FILTER_DATE = `${MAX_FILTER_YEAR}-12-31`;

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True only for a real calendar date written as YYYY-MM-DD (so 2026-02-30 is rejected). */
export function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_FILTER_YEAR || year > MAX_FILTER_YEAR) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  // Build the date and read it back: JavaScript rolls 30 Feb over to March, which we detect here.
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

/** The first instant of that calendar day in IST. */
export function startOfDayIST(date: string): Date {
  if (!isValidDateString(date)) throw new RangeError(`Invalid date: ${date}`);
  return new Date(`${date}T00:00:00.000${IST_OFFSET}`);
}

/** The first instant of the NEXT calendar day in IST (used as an exclusive upper bound). */
export function startOfNextDayIST(date: string): Date {
  return new Date(startOfDayIST(date).getTime() + ONE_DAY_MS); // IST has no DST, so a day is always 24h
}

export type DateRangeErrors = { startDate?: string; endDate?: string };

/** Returns an error message per field, or an empty object when the range is fine. */
export function validateDateRange(startDate?: string, endDate?: string): DateRangeErrors {
  const errors: DateRangeErrors = {};
  if (startDate && !isValidDateString(startDate)) {
    errors.startDate = "Enter a valid start date (YYYY-MM-DD, between 1970 and 2100).";
  }
  if (endDate && !isValidDateString(endDate)) {
    errors.endDate = "Enter a valid end date (YYYY-MM-DD, between 1970 and 2100).";
  }
  if (!errors.startDate && !errors.endDate && startDate && endDate && startDate > endDate) {
    // YYYY-MM-DD strings sort in date order, so a plain string comparison is correct here.
    errors.endDate = "End date must be on or after the start date.";
  }
  return errors;
}

/** One message for the UI (start date problems first). */
export function getDateRangeError(startDate?: string, endDate?: string): string {
  const errors = validateDateRange(startDate, endDate);
  return errors.startDate ?? errors.endDate ?? "";
}

/**
 * Converts the two YYYY-MM-DD strings into a Prisma `createdAt` filter:
 *   start only -> { gte: start of that day }
 *   end only   -> { lt:  start of the day after }
 *   both       -> { gte, lt }
 *   neither    -> undefined (no date filtering)
 * Throws for invalid input; the API validates first, so this is a safety net.
 */
export function buildOrderDateRange(
  startDate?: string,
  endDate?: string
): { gte?: Date; lt?: Date } | undefined {
  const errors = validateDateRange(startDate, endDate);
  const message = errors.startDate ?? errors.endDate;
  if (message) throw new RangeError(message);

  const range: { gte?: Date; lt?: Date } = {};
  if (startDate) range.gte = startOfDayIST(startDate);
  if (endDate) range.lt = startOfNextDayIST(endDate);
  return range.gte || range.lt ? range : undefined;
}

/** "2026-03-05" -> "05 Mar 2026" (no time zone maths, the value is already a calendar date). */
export function formatDateOnly(date: string): string {
  if (!isValidDateString(date)) return date;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));
}

/** A sentence that tells the user which filters are active (or "" when none). */
export function describeFilters(filters: {
  status?: string;
  startDate?: string;
  endDate?: string;
}): string {
  const hasStatus = Boolean(filters.status && filters.status !== "ALL");
  const hasDates = Boolean(filters.startDate || filters.endDate);
  if (!hasStatus && !hasDates) return "";

  let text = "Showing customers with at least one ";
  if (hasStatus) text += `${filters.status!.toLowerCase()} `;
  text += "order";

  if (filters.startDate && filters.endDate) {
    text += ` placed from ${formatDateOnly(filters.startDate)} to ${formatDateOnly(filters.endDate)}`;
  } else if (filters.startDate) {
    text += ` placed on or after ${formatDateOnly(filters.startDate)}`;
  } else if (filters.endDate) {
    text += ` placed on or before ${formatDateOnly(filters.endDate)}`;
  }
  return `${text}. Order count and last order always show each customer's overall totals.`;
}
