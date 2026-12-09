import { describe, it, expect } from "vitest";
import { buildCustomerWhere, normalizeSearchTerm, phoneSearchCandidates } from "@/lib/search";

describe("normalizeSearchTerm", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizeSearchTerm("  Priya    Nair  ")).toBe("Priya Nair");
  });
  it("handles null, undefined and empty input", () => {
    expect(normalizeSearchTerm(null)).toBe("");
    expect(normalizeSearchTerm(undefined)).toBe("");
    expect(normalizeSearchTerm("   ")).toBe("");
  });
  it("caps very long input at 100 characters", () => {
    expect(normalizeSearchTerm("a".repeat(500))).toHaveLength(100);
  });
});

describe("phoneSearchCandidates", () => {
  it("returns digits for phone-like text", () => {
    expect(phoneSearchCandidates("90000 00101")).toEqual(["9000000101"]);
    expect(phoneSearchCandidates("(900) 000-0101")).toEqual(["9000000101"]);
  });
  it("also tries the last 10 digits when a country code is typed", () => {
    expect(phoneSearchCandidates("+91 90000 00101")).toEqual(["919000000101", "9000000101"]);
  });
  it("returns nothing for names or mixed text", () => {
    expect(phoneSearchCandidates("priya")).toEqual([]);
    expect(phoneSearchCandidates("priya 123")).toEqual([]);
    expect(phoneSearchCandidates("")).toEqual([]);
    expect(phoneSearchCandidates("+ -")).toEqual([]);
  });
});

describe("buildCustomerWhere", () => {
  it("returns an empty filter when there is no search and status is ALL", () => {
    expect(buildCustomerWhere({})).toEqual({});
    expect(buildCustomerWhere({ q: "   ", status: "ALL" })).toEqual({});
  });

  it("searches the name case-insensitively", () => {
    expect(buildCustomerWhere({ q: "priya" })).toEqual({
      AND: [{ OR: [{ name: { contains: "priya", mode: "insensitive" } }] }],
    });
  });

  it("searches name AND phone when the text looks like a phone number", () => {
    expect(buildCustomerWhere({ q: "90000" })).toEqual({
      AND: [
        {
          OR: [
            { name: { contains: "90000", mode: "insensitive" } },
            { phone: { contains: "90000" } },
          ],
        },
      ],
    });
  });

  it("filters by status using 'at least one order with that status'", () => {
    expect(buildCustomerWhere({ status: "PENDING" })).toEqual({
      AND: [{ orders: { some: { status: "PENDING" } } }],
    });
  });

  it("combines search and status", () => {
    const where = buildCustomerWhere({ q: "rohan", status: "DELIVERED" });
    expect(where.AND).toHaveLength(2);
  });

  it("passes special characters through as plain text (Prisma parameterises them)", () => {
    const where = buildCustomerWhere({ q: "'; DROP TABLE \"Customer\"; --" });
    expect(JSON.stringify(where)).toContain("DROP TABLE");
    expect(where.AND).toHaveLength(1); // still just one name condition, nothing executed
  });
});

describe("buildCustomerWhere with dates", () => {
  const startOf = (iso: string) => new Date(iso);

  it("start date only -> an order on or after the start of that IST day", () => {
    expect(buildCustomerWhere({ startDate: "2026-03-05" })).toEqual({
      AND: [{ orders: { some: { createdAt: { gte: startOf("2026-03-04T18:30:00.000Z") } } } }],
    });
  });

  it("end date only -> an order before the start of the next IST day", () => {
    expect(buildCustomerWhere({ endDate: "2026-03-05" })).toEqual({
      AND: [{ orders: { some: { createdAt: { lt: startOf("2026-03-05T18:30:00.000Z") } } } }],
    });
  });

  it("date range -> one 'some' condition with both bounds", () => {
    expect(buildCustomerWhere({ startDate: "2026-03-01", endDate: "2026-03-31" })).toEqual({
      AND: [
        {
          orders: {
            some: {
              createdAt: {
                gte: startOf("2026-02-28T18:30:00.000Z"),
                lt: startOf("2026-03-31T18:30:00.000Z"),
              },
            },
          },
        },
      ],
    });
  });

  it("status AND dates must match the SAME order (one 'some' block)", () => {
    const where = buildCustomerWhere({ status: "PENDING", startDate: "2026-03-01", endDate: "2026-03-31" });
    expect(where.AND).toHaveLength(1);
    expect(where).toEqual({
      AND: [
        {
          orders: {
            some: {
              status: "PENDING",
              createdAt: {
                gte: startOf("2026-02-28T18:30:00.000Z"),
                lt: startOf("2026-03-31T18:30:00.000Z"),
              },
            },
          },
        },
      ],
    });
  });

  it("combines text search, status and dates", () => {
    const where = buildCustomerWhere({ q: "priya", status: "DELIVERED", startDate: "2026-03-01", endDate: "2026-03-31" });
    expect(where.AND).toHaveLength(2);
    const [search, orders] = where.AND as Record<string, unknown>[];
    expect(search).toEqual({ OR: [{ name: { contains: "priya", mode: "insensitive" } }] });
    expect(orders).toMatchObject({ orders: { some: { status: "DELIVERED" } } });
  });

  it("phone search still works together with dates", () => {
    const where = buildCustomerWhere({ q: "90000", startDate: "2026-03-01" });
    expect(JSON.stringify(where)).toContain('"phone":{"contains":"90000"}');
    expect(where.AND).toHaveLength(2);
  });

  it("status ALL and no dates still gives an empty filter", () => {
    expect(buildCustomerWhere({ status: "ALL", startDate: undefined, endDate: undefined })).toEqual({});
  });

  it("never narrows the included orders or counts (only the customer filter changes)", () => {
    // The filter is on the customer's "orders: { some }". It has no 'include' or 'select',
    // so order count and last order are computed separately over ALL orders by the API.
    const where = buildCustomerWhere({ startDate: "2026-03-01" });
    expect(Object.keys(where)).toEqual(["AND"]);
  });

  it("throws for invalid dates or a start date after the end date", () => {
    expect(() => buildCustomerWhere({ startDate: "2026-02-30" })).toThrow(RangeError);
    expect(() => buildCustomerWhere({ endDate: "garbage" })).toThrow(RangeError);
    expect(() => buildCustomerWhere({ startDate: "2026-05-01", endDate: "2026-04-01" })).toThrow(/on or after/);
  });
});
