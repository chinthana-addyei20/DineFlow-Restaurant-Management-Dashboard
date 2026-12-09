import { describe, it, expect } from "vitest";
import {
  isValidDateString,
  startOfDayIST,
  startOfNextDayIST,
  validateDateRange,
  getDateRangeError,
  buildOrderDateRange,
  formatDateOnly,
  describeFilters,
} from "@/lib/dates";

describe("isValidDateString", () => {
  it.each(["2026-03-05", "2020-02-29", "1970-01-01", "2100-12-31"])("accepts %s", (value) => {
    expect(isValidDateString(value)).toBe(true);
  });

  it.each([
    "",
    "abc",
    "2026-3-5",
    "2026/03/05",
    "20260305",
    "05-03-2026",
    "2026-13-01", // month 13
    "2026-00-10",
    "2026-02-30", // 30 February does not exist
    "2026-02-29", // 2026 is not a leap year
    "2026-04-31",
    "2026-01-00",
    "1969-12-31", // before the supported range
    "2101-01-01", // after the supported range
    "20200-01-01",
    " 2026-03-05",
    "2026-03-05T10:00:00Z",
  ])("rejects %j", (value) => {
    expect(isValidDateString(value)).toBe(false);
  });

  it("rejects non-strings", () => {
    expect(isValidDateString(undefined)).toBe(false);
    expect(isValidDateString(null)).toBe(false);
    expect(isValidDateString(20260305)).toBe(false);
  });
});

describe("IST day boundaries", () => {
  it("starts a day at 00:00 IST, which is 18:30 UTC the day before", () => {
    expect(startOfDayIST("2026-03-05").toISOString()).toBe("2026-03-04T18:30:00.000Z");
  });

  it("the next-day boundary is exactly 24 hours later (end date is inclusive)", () => {
    expect(startOfNextDayIST("2026-03-05").toISOString()).toBe("2026-03-05T18:30:00.000Z");
  });

  it("handles month and year ends", () => {
    expect(startOfNextDayIST("2026-12-31").toISOString()).toBe("2026-12-31T18:30:00.000Z");
    expect(startOfNextDayIST("2020-02-29").toISOString()).toBe("2020-02-29T18:30:00.000Z");
  });

  it("throws for an invalid date", () => {
    expect(() => startOfDayIST("2026-02-30")).toThrow(RangeError);
  });
});

describe("validateDateRange / getDateRangeError", () => {
  it("accepts no dates, one date, a range and a single-day range", () => {
    expect(validateDateRange()).toEqual({});
    expect(validateDateRange("2026-01-01", undefined)).toEqual({});
    expect(validateDateRange(undefined, "2026-01-31")).toEqual({});
    expect(validateDateRange("2026-01-01", "2026-01-31")).toEqual({});
    expect(validateDateRange("2026-01-15", "2026-01-15")).toEqual({});
  });

  it("flags an invalid start date on startDate", () => {
    expect(validateDateRange("2026-02-30", undefined).startDate).toMatch(/valid start date/);
  });

  it("flags an invalid end date on endDate", () => {
    expect(validateDateRange(undefined, "nope").endDate).toMatch(/valid end date/);
  });

  it("flags a start date that is later than the end date", () => {
    expect(validateDateRange("2026-02-01", "2026-01-31").endDate).toBe(
      "End date must be on or after the start date."
    );
  });

  it("does not also report the order problem when a date is invalid", () => {
    const errors = validateDateRange("garbage", "2026-01-01");
    expect(errors.startDate).toBeDefined();
    expect(errors.endDate).toBeUndefined();
  });

  it("getDateRangeError returns one message or an empty string", () => {
    expect(getDateRangeError("2026-01-01", "2026-01-31")).toBe("");
    expect(getDateRangeError("2026-02-01", "2026-01-01")).toMatch(/on or after/);
    expect(getDateRangeError("bad", "worse")).toMatch(/start date/);
  });
});

describe("buildOrderDateRange", () => {
  it("returns undefined when no dates are given", () => {
    expect(buildOrderDateRange()).toBeUndefined();
    expect(buildOrderDateRange(undefined, undefined)).toBeUndefined();
  });

  it("start date only -> gte", () => {
    const range = buildOrderDateRange("2026-03-05");
    expect(range?.gte?.toISOString()).toBe("2026-03-04T18:30:00.000Z");
    expect(range?.lt).toBeUndefined();
  });

  it("end date only -> lt the start of the following day", () => {
    const range = buildOrderDateRange(undefined, "2026-03-05");
    expect(range?.gte).toBeUndefined();
    expect(range?.lt?.toISOString()).toBe("2026-03-05T18:30:00.000Z");
  });

  it("both dates -> gte and lt", () => {
    const range = buildOrderDateRange("2026-03-01", "2026-03-31");
    expect(range?.gte?.toISOString()).toBe("2026-02-28T18:30:00.000Z");
    expect(range?.lt?.toISOString()).toBe("2026-03-31T18:30:00.000Z");
  });

  it("a single-day range covers exactly 24 hours", () => {
    const range = buildOrderDateRange("2026-03-05", "2026-03-05");
    expect(range!.lt!.getTime() - range!.gte!.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it("throws RangeError for invalid input and for start after end", () => {
    expect(() => buildOrderDateRange("2026-13-01")).toThrow(RangeError);
    expect(() => buildOrderDateRange(undefined, "abc")).toThrow(RangeError);
    expect(() => buildOrderDateRange("2026-02-01", "2026-01-01")).toThrow(/on or after/);
  });
});

describe("formatDateOnly and describeFilters", () => {
  it("formats a calendar date without time-zone shifts", () => {
    expect(formatDateOnly("2026-03-05")).toBe("05 Mar 2026");
    expect(formatDateOnly("2026-01-01")).toBe("01 Jan 2026");
    expect(formatDateOnly("2026-12-31")).toBe("31 Dec 2026");
  });

  it("returns the text unchanged if it is not a valid date", () => {
    expect(formatDateOnly("nope")).toBe("nope");
  });

  it("returns an empty string when no filter is active", () => {
    expect(describeFilters({})).toBe("");
    expect(describeFilters({ status: "ALL" })).toBe("");
  });

  it("describes status only, dates only and both", () => {
    expect(describeFilters({ status: "PENDING" })).toContain("at least one pending order.");
    expect(describeFilters({ startDate: "2026-03-01", endDate: "2026-03-31" })).toContain(
      "placed from 01 Mar 2026 to 31 Mar 2026"
    );
    expect(describeFilters({ startDate: "2026-03-01" })).toContain("on or after 01 Mar 2026");
    expect(describeFilters({ endDate: "2026-03-31" })).toContain("on or before 31 Mar 2026");
    expect(describeFilters({ status: "DELIVERED", startDate: "2026-03-01" })).toContain(
      "at least one delivered order placed on or after"
    );
  });

  it("always reminds the user that counts are overall totals", () => {
    expect(describeFilters({ status: "CANCELLED" })).toContain("overall totals");
  });
});
