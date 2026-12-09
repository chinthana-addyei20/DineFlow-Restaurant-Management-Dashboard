import type { Prisma } from "@prisma/client";
import type { StatusFilter } from "./validation";
import { buildOrderDateRange } from "./dates";

/** Collapse repeated spaces, trim, and cap the length. */
export function normalizeSearchTerm(raw?: string | null): string {
  return (raw ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
}

/**
 * If the search text looks like a phone number (digits, spaces, +, -, brackets),
 * return the digit strings we should look for in the phone column.
 * Example: "+91 90000 00101" -> ["919000000101", "9000000101"]
 */
export function phoneSearchCandidates(term: string): string[] {
  if (!term || !/^[+\d\s()-]+$/.test(term)) return [];
  const digits = term.replace(/\D/g, "");
  if (digits.length === 0) return [];
  const candidates = [digits];
  if (digits.length > 10) candidates.push(digits.slice(-10)); // drop a country code
  return candidates;
}

/**
 * Builds the Prisma "where" filter for the customer list.
 *  - search: customer name (case-insensitive) OR phone number
 *  - status and/or dates: the customer must have at least one order that matches
 *    ALL of the chosen order conditions AT THE SAME TIME. So "Pending" + "1-31 Jan"
 *    means "has a pending order placed in January" (not "has some pending order and
 *    some other order in January").
 *  - dates use the order's creation date (createdAt). See src/lib/dates.ts.
 * This function does not touch the database, so it is easy to unit test.
 * It throws a RangeError for invalid dates (the API validates them first).
 */
export function buildCustomerWhere(input: {
  q?: string | null;
  status?: StatusFilter;
  startDate?: string;
  endDate?: string;
}): Prisma.CustomerWhereInput {
  const term = normalizeSearchTerm(input.q);
  const conditions: Prisma.CustomerWhereInput[] = [];

  if (term) {
    conditions.push({
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        ...phoneSearchCandidates(term).map((digits) => ({
          phone: { contains: digits },
        })),
      ],
    });
  }

  const orderConditions: Prisma.OrderWhereInput = {};
  if (input.status && input.status !== "ALL") orderConditions.status = input.status;
  const createdAt = buildOrderDateRange(input.startDate, input.endDate);
  if (createdAt) orderConditions.createdAt = createdAt;
  if (Object.keys(orderConditions).length > 0) {
    conditions.push({ orders: { some: orderConditions } });
  }

  return conditions.length > 0 ? { AND: conditions } : {};
}
