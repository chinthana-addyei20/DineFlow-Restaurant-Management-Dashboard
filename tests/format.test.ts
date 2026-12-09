import { describe, it, expect } from "vitest";
import { formatPhone, formatDate, formatCurrency, initials, safeRedirectPath, statusLabel } from "@/lib/format";

describe("formatting helpers", () => {
  it("formats 10-digit phone numbers and leaves other values alone", () => {
    expect(formatPhone("9000000101")).toBe("+91 90000 00101");
    expect(formatPhone("12345")).toBe("12345");
  });

  it("shows a dash for missing or invalid dates", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(undefined)).toBe("—");
    expect(formatDate("not a date")).toBe("—");
  });

  it("formats a valid date", () => {
    expect(formatDate("2026-03-05T10:00:00.000Z")).toMatch(/05 Mar 2026/);
  });

  it("formats currency in rupees", () => {
    expect(formatCurrency(1234.5)).toContain("1,234.50");
    expect(formatCurrency(0)).toContain("0");
  });

  it("builds initials safely", () => {
    expect(initials("Priya Nair")).toBe("PN");
    expect(initials("Madonna")).toBe("M");
    expect(initials("   ")).toBe("?");
  });

  it("capitalises status labels", () => {
    expect(statusLabel("PENDING")).toBe("Pending");
  });
});

describe("safeRedirectPath (open-redirect protection)", () => {
  it("allows normal in-site paths", () => {
    expect(safeRedirectPath("/dashboard/customers/3")).toBe("/dashboard/customers/3");
  });
  it.each([null, undefined, "", "https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)"])(
    "falls back for %j",
    (value) => {
      expect(safeRedirectPath(value)).toBe("/dashboard");
    }
  );
});
