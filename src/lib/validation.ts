import { z } from "zod";
import { validateDateRange } from "./dates";

/**
 * Validation rules shared by the browser forms AND the API routes.
 * Using one set of rules in both places keeps the behaviour consistent.
 */

// bcrypt only uses the first 72 BYTES of a password, so we reject longer ones.
const MAX_PASSWORD_BYTES = 72;

export const emailSchema = z
  .string({ required_error: "Email is required" })
  .trim()
  .toLowerCase()
  .min(1, "Email is required")
  .max(254, "Email is too long")
  .email("Enter a valid email address");

export const passwordSchema = z
  .string({ required_error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Za-z]/, "Password must include at least one letter")
  .regex(/[0-9]/, "Password must include at least one number")
  .refine(
    (value) => new TextEncoder().encode(value).length <= MAX_PASSWORD_BYTES,
    "Password is too long (maximum 72 characters)"
  );

export const nameSchema = z
  .string({ required_error: "Name is required" })
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(60, "Name must be 60 characters or fewer")
  .regex(
    /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u,
    "Name can only contain letters, spaces, dots, apostrophes and hyphens"
  );

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  // At login we only check that something was typed. Strength rules apply at signup.
  password: z
    .string({ required_error: "Password is required" })
    .min(1, "Password is required")
    .max(200, "Password is too long"),
});

export const ORDER_STATUS_FILTERS = ["ALL", "PENDING", "DELIVERED", "CANCELLED"] as const;
export type StatusFilter = (typeof ORDER_STATUS_FILTERS)[number];

// An empty value (?startDate=) means "no date filter", just like leaving it out.
const optionalDateParam = z
  .string()
  .max(32, "Date is too long")
  .optional()
  .transform((value) => {
    const trimmed = (value ?? "").trim();
    return trimmed === "" ? undefined : trimmed;
  });

export const customerQuerySchema = z
  .object({
    q: z
      .string()
      .max(100, "Search text must be 100 characters or fewer")
      .optional()
      .transform((value) => (value ?? "").replace(/\s+/g, " ").trim()),
    status: z.enum(ORDER_STATUS_FILTERS).default("ALL"),
    // Dates are YYYY-MM-DD. They are checked in superRefine below.
    startDate: optionalDateParam,
    endDate: optionalDateParam,
    page: z.coerce.number().int().min(1).max(100000).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(10),
  })
  .superRefine((value, ctx) => {
    // Same rules as the browser: real calendar dates, and start must not be after end.
    const errors = validateDateRange(value.startDate, value.endDate);
    for (const [field, message] of Object.entries(errors)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
    }
  });
export type CustomerQuery = z.infer<typeof customerQuerySchema>;

export const idParamSchema = z.coerce.number().int().positive().max(2147483647);

/** Turns a zod error into { fieldName: "first error message" } for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!(key in result)) result[key] = issue.message;
  }
  return result;
}
