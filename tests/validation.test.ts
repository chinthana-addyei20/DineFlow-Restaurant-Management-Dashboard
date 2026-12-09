import { describe, it, expect } from "vitest";
import {
  signupSchema,
  loginSchema,
  customerQuerySchema,
  idParamSchema,
  fieldErrors,
} from "@/lib/validation";

const validSignup = { name: "Chinthana A", email: "user@example.com", password: "Passw0rd123" };

describe("signup validation", () => {
  it("accepts valid input and lowercases/trims the email", () => {
    const result = signupSchema.safeParse({ ...validSignup, email: "  User@Example.COM " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("user@example.com");
  });

  it.each(["", "not-an-email", "a@b", "@example.com", "user@", "user name@example.com"])(
    "rejects invalid email %j",
    (email) => {
      expect(signupSchema.safeParse({ ...validSignup, email }).success).toBe(false);
    }
  );

  it("rejects a password shorter than 8 characters", () => {
    const result = signupSchema.safeParse({ ...validSignup, password: "Ab1" });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrors(result.error).password).toMatch(/at least 8/);
  });

  it("rejects a password with no number", () => {
    expect(signupSchema.safeParse({ ...validSignup, password: "OnlyLetters" }).success).toBe(false);
  });

  it("rejects a password with no letter", () => {
    expect(signupSchema.safeParse({ ...validSignup, password: "12345678" }).success).toBe(false);
  });

  it("rejects a password longer than 72 bytes (bcrypt limit)", () => {
    expect(signupSchema.safeParse({ ...validSignup, password: "a1".repeat(37) }).success).toBe(false);
    expect(signupSchema.safeParse({ ...validSignup, password: "a1".repeat(36) }).success).toBe(true);
  });

  it("counts bytes, not characters, for the password limit", () => {
    // 30 emoji = 30 characters but 120 bytes
    expect(signupSchema.safeParse({ ...validSignup, password: "😀".repeat(30) + "a1" }).success).toBe(false);
  });

  it("rejects names that are too short, too long, or contain digits/symbols", () => {
    expect(signupSchema.safeParse({ ...validSignup, name: "A" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...validSignup, name: "A".repeat(61) }).success).toBe(false);
    expect(signupSchema.safeParse({ ...validSignup, name: "R2D2<script>" }).success).toBe(false);
  });

  it("accepts names with apostrophes, hyphens and non-English letters", () => {
    expect(signupSchema.safeParse({ ...validSignup, name: "Mary-Anne O'Neil" }).success).toBe(true);
    expect(signupSchema.safeParse({ ...validSignup, name: "ಚಿಂತನ" }).success).toBe(true);
  });

  it("reports every missing field", () => {
    const result = signupSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(fieldErrors(result.error)).sort()).toEqual(["email", "name", "password"]);
    }
  });
});

describe("login validation", () => {
  it("accepts an email and any non-empty password", () => {
    expect(loginSchema.safeParse({ email: "user@example.com", password: "x" }).success).toBe(true);
  });

  it("rejects an empty password and a bad email", () => {
    const result = loginSchema.safeParse({ email: "nope", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = fieldErrors(result.error);
      expect(errors.email).toBeDefined();
      expect(errors.password).toBeDefined();
    }
  });
});

describe("customer list query validation", () => {
  it("applies defaults when nothing is given", () => {
    expect(customerQuerySchema.parse({})).toEqual({
      q: "",
      status: "ALL",
      startDate: undefined,
      endDate: undefined,
      page: 1,
      pageSize: 10,
    });
  });

  it("normalises the search text", () => {
    expect(customerQuerySchema.parse({ q: "  priya   nair " }).q).toBe("priya nair");
  });

  it("coerces page and pageSize from strings", () => {
    const parsed = customerQuerySchema.parse({ page: "3", pageSize: "20" });
    expect(parsed.page).toBe(3);
    expect(parsed.pageSize).toBe(20);
  });

  it.each([{ status: "SHIPPED" }, { status: "pending" }, { page: "0" }, { page: "-1" }, { page: "abc" }, { pageSize: "500" }, { page: "1.5" }])(
    "rejects invalid query %j",
    (query) => {
      expect(customerQuerySchema.safeParse(query).success).toBe(false);
    }
  );

  it("rejects a search longer than 100 characters", () => {
    expect(customerQuerySchema.safeParse({ q: "a".repeat(101) }).success).toBe(false);
  });
});

describe("customer list query: date parameters", () => {
  it("accepts a start date, an end date and a range", () => {
    expect(customerQuerySchema.parse({ startDate: "2026-03-01" }).startDate).toBe("2026-03-01");
    expect(customerQuerySchema.parse({ endDate: "2026-03-31" }).endDate).toBe("2026-03-31");
    const range = customerQuerySchema.parse({ startDate: "2026-03-01", endDate: "2026-03-31" });
    expect([range.startDate, range.endDate]).toEqual(["2026-03-01", "2026-03-31"]);
  });

  it("accepts a one-day range (start equals end)", () => {
    expect(customerQuerySchema.safeParse({ startDate: "2026-03-05", endDate: "2026-03-05" }).success).toBe(true);
  });

  it("treats empty or blank dates as 'no filter'", () => {
    const parsed = customerQuerySchema.parse({ startDate: "", endDate: "   " });
    expect(parsed.startDate).toBeUndefined();
    expect(parsed.endDate).toBeUndefined();
  });

  it.each(["abc", "2026-13-01", "2026-02-30", "2026/03/01", "03-01-2026", "1960-01-01", "2200-01-01"])(
    "rejects invalid startDate %j with a startDate error",
    (startDate) => {
      const result = customerQuerySchema.safeParse({ startDate });
      expect(result.success).toBe(false);
      if (!result.success) expect(fieldErrors(result.error).startDate).toBeDefined();
    }
  );

  it("rejects an invalid endDate with an endDate error", () => {
    const result = customerQuerySchema.safeParse({ endDate: "2026-02-30" });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrors(result.error).endDate).toBeDefined();
  });

  it("rejects a start date later than the end date", () => {
    const result = customerQuerySchema.safeParse({ startDate: "2026-04-01", endDate: "2026-03-01" });
    expect(result.success).toBe(false);
    if (!result.success) expect(fieldErrors(result.error).endDate).toBe("End date must be on or after the start date.");
  });

  it("reports both fields when both dates are invalid", () => {
    const result = customerQuerySchema.safeParse({ startDate: "x", endDate: "y" });
    expect(result.success).toBe(false);
    if (!result.success) expect(Object.keys(fieldErrors(result.error)).sort()).toEqual(["endDate", "startDate"]);
  });

  it("dates combine with search text and status", () => {
    const parsed = customerQuerySchema.parse({ q: " priya ", status: "PENDING", startDate: "2026-03-01", endDate: "2026-03-31" });
    expect(parsed).toMatchObject({ q: "priya", status: "PENDING", startDate: "2026-03-01", endDate: "2026-03-31" });
  });
});

describe("customer id validation", () => {
  it("accepts positive whole numbers", () => {
    expect(idParamSchema.parse("42")).toBe(42);
  });
  it.each(["0", "-5", "abc", "", "1.5", "99999999999", "1e3x"])("rejects %j", (value) => {
    expect(idParamSchema.safeParse(value).success).toBe(false);
  });
});
