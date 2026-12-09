/**
 * Database-backed tests for GET /api/customers (search + status + date filters).
 *
 * They call the real route handler and the real Prisma queries against the database in
 * DATABASE_URL. They only create and delete their own fixture rows (emails ending in
 * "@datefilter-test.invalid", names starting with "Aaa Dftest"), all dated in 2020, so
 * your seed data is never touched. If the database cannot be reached the tests are SKIPPED
 * (a warning is printed), so `npm test` still works without PostgreSQL.
 */
import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

// The route needs a logged-in user. We replace only the session helper (cookie reading).
vi.mock("@/lib/session", () => ({
  getSession: async () => ({ userId: 1, email: "tester@example.com", name: "Tester" }),
  unauthorized: () => Response.json({ error: "You must be logged in." }, { status: 401 }),
  jsonError: (status: number, error: string, fields?: Record<string, string>) =>
    Response.json(fields ? { error, fields } : { error }, { status }),
}));

async function databaseIsReady(): Promise<boolean> {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  try {
    const { Client } = await import("pg");
    const client = new Client({ connectionString: url, connectionTimeoutMillis: 3000 });
    await client.connect();
    await client.query('SELECT 1 FROM "Customer" LIMIT 1'); // also proves the migration was applied
    await client.end();
    return true;
  } catch {
    return false;
  }
}

const dbReady = await databaseIsReady();
if (!dbReady) {
  console.warn(
    "\n[customers-api.test] SKIPPED: cannot reach the database in DATABASE_URL " +
      "(or the tables are missing). Start PostgreSQL, run `npm run db:migrate`, and re-run.\n"
  );
}

const MARK = "@datefilter-test.invalid";
const PREFIX = "Aaa Dftest ";

type Status = "PENDING" | "DELIVERED" | "CANCELLED";
// Times are UTC. IST = UTC + 5:30, so 06:30Z is 12:00 noon IST on the same date.
const fixtures: { key: string; phone: string; orders: [string, Status][] }[] = [
  {
    key: "Alice",
    phone: "7000000001",
    orders: [
      ["2020-01-10T06:30:00Z", "DELIVERED"],
      ["2020-03-15T06:30:00Z", "PENDING"],
      ["2020-06-20T06:30:00Z", "CANCELLED"],
    ],
  },
  {
    key: "Bob",
    phone: "7000000002",
    orders: [
      ["2020-02-05T06:30:00Z", "PENDING"],
      ["2020-02-25T06:30:00Z", "PENDING"],
    ],
  },
  { key: "Carol", phone: "7000000003", orders: [] }, // a customer with ZERO orders
  // 2020-04-30 23:59:59 IST: the very last second of 30 April in IST
  { key: "Dev", phone: "7000000004", orders: [["2020-04-30T18:29:59Z", "DELIVERED"]] },
  // 2020-05-01 00:00:00 IST: the very first second of 1 May in IST
  { key: "Esha", phone: "7000000005", orders: [["2020-04-30T18:30:00Z", "PENDING"]] },
];

type Row = {
  name: string;
  orderCount: number;
  lastOrder: { orderNumber: string; status: string; placedAt: string } | null;
};
type ListBody = {
  customers: Row[];
  pagination: { total: number; totalPages: number; page: number };
  error?: string;
  fields?: Record<string, string>;
};

describe.skipIf(!dbReady)("GET /api/customers with date, status and search filters (PostgreSQL)", () => {
  let GET: (request: Request) => Promise<Response>;
  let prisma: typeof import("@/lib/prisma").prisma;

  async function cleanup() {
    await prisma.customer.deleteMany({ where: { email: { endsWith: MARK } } }); // orders cascade
  }

  async function call(query: Record<string, string> = {}) {
    const url = "http://localhost/api/customers?" + new URLSearchParams(query).toString();
    const response = await GET(new Request(url));
    return { status: response.status, body: (await response.json()) as ListBody };
  }

  /** Names of OUR fixture customers in the response (ignores any other customers in the database). */
  const names = (body: ListBody) =>
    body.customers.filter((c) => c.name.startsWith(PREFIX)).map((c) => c.name.slice(PREFIX.length));

  beforeAll(async () => {
    ({ prisma } = await import("@/lib/prisma"));
    ({ GET } = await import("@/app/api/customers/route"));
    await cleanup();
    for (const f of fixtures) {
      await prisma.customer.create({
        data: {
          name: PREFIX + f.key,
          phone: f.phone,
          email: `dftest.${f.key.toLowerCase()}${MARK}`,
          orders: {
            create: f.orders.map(([createdAt, status], i) => ({
              orderNumber: `DFT-${f.key.toUpperCase()}-${i + 1}`,
              status,
              totalAmount: "100.00",
              itemsSummary: "Test item",
              createdAt: new Date(createdAt),
            })),
          },
        },
      });
    }
  });

  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  describe("start date", () => {
    it("includes customers with at least one order on or after the start date", async () => {
      const { status, body } = await call({ startDate: "2020-03-01" });
      expect(status).toBe(200);
      // Alice (15 Mar + 20 Jun), Dev (30 Apr), Esha (1 May). Not Bob (Feb only), not Carol (no orders).
      expect(names(body)).toEqual(["Alice", "Dev", "Esha"]);
    });

    it("includes an order placed exactly at 00:00 IST on the start date", async () => {
      const { body } = await call({ startDate: "2020-05-01", endDate: "2020-05-01" });
      expect(names(body)).toEqual(["Esha"]);
    });

    it("excludes an order placed one second before the start date begins (IST)", async () => {
      const { body } = await call({ startDate: "2020-05-01" });
      expect(names(body)).not.toContain("Dev"); // Dev's only order is 23:59:59 IST on 30 April
    });
  });

  describe("end date", () => {
    it("includes customers with at least one order on or before the end date", async () => {
      const { status, body } = await call({ endDate: "2020-02-28", q: "dftest" });
      expect(status).toBe(200);
      expect(names(body)).toEqual(["Alice", "Bob"]);
    });

    it("end date is inclusive for the whole day, up to 23:59:59 IST", async () => {
      const { body } = await call({ startDate: "2020-04-30", endDate: "2020-04-30" });
      expect(names(body)).toEqual(["Dev"]); // Dev (23:59:59 IST) in, Esha (00:00:00 IST next day) out
    });
  });

  describe("date range", () => {
    it("returns customers with an order inside the range", async () => {
      const { body } = await call({ startDate: "2020-02-01", endDate: "2020-03-31" });
      expect(names(body)).toEqual(["Alice", "Bob"]); // Alice via 15 Mar, Bob via February
    });

    it("a single-day range works (start = end)", async () => {
      const { body } = await call({ startDate: "2020-01-10", endDate: "2020-01-10" });
      expect(names(body)).toEqual(["Alice"]);
    });

    it("includes a customer once, even if several orders match", async () => {
      const { body } = await call({ startDate: "2020-02-01", endDate: "2020-02-29", q: "bob" });
      expect(names(body)).toEqual(["Bob"]); // Bob has 2 matching orders but appears one time
      expect(body.pagination.total).toBe(1);
    });

    it("keeps order count and last order accurate (overall totals, not just matching orders)", async () => {
      // Only Alice's 15 March order is inside this range, but she has 3 orders in total.
      const { body } = await call({ startDate: "2020-03-01", endDate: "2020-03-31", q: "alice" });
      expect(names(body)).toEqual(["Alice"]);
      const alice = body.customers[0];
      expect(alice.orderCount).toBe(3);
      expect(alice.lastOrder?.orderNumber).toBe("DFT-ALICE-3"); // the 20 June order, outside the range
      expect(alice.lastOrder?.status).toBe("CANCELLED");
      expect(alice.lastOrder?.placedAt).toBe("2020-06-20T06:30:00.000Z");
    });

    it("returns the same order count with and without the date filter", async () => {
      const withDates = await call({ startDate: "2020-01-01", endDate: "2020-01-31", q: "alice" });
      const without = await call({ q: "alice" });
      expect(withDates.body.customers[0].orderCount).toBe(without.body.customers[0].orderCount);
      expect(withDates.body.customers[0].lastOrder).toEqual(without.body.customers[0].lastOrder);
    });
  });

  describe("combined filters (search + status + dates)", () => {
    it("status + dates must match the SAME order", async () => {
      // Alice has a PENDING order (March) and a January order, but the January one is DELIVERED.
      const pending = await call({ status: "PENDING", startDate: "2020-01-01", endDate: "2020-01-31", q: "dftest" });
      expect(names(pending.body)).toEqual([]);
      const delivered = await call({ status: "DELIVERED", startDate: "2020-01-01", endDate: "2020-01-31", q: "dftest" });
      expect(names(delivered.body)).toEqual(["Alice"]);
    });

    it("name search + status + date range", async () => {
      const bob = await call({ q: "bob", status: "PENDING", startDate: "2020-02-01", endDate: "2020-02-28" });
      expect(names(bob.body)).toEqual(["Bob"]);
      const alice = await call({ q: "alice", status: "PENDING", startDate: "2020-02-01", endDate: "2020-02-28" });
      expect(names(alice.body)).toEqual([]);
    });

    it("search is case-insensitive together with dates", async () => {
      const { body } = await call({ q: "BOB", startDate: "2020-02-01" });
      expect(names(body)).toEqual(["Bob"]);
    });

    it("phone search + dates", async () => {
      const hit = await call({ q: "7000000001", startDate: "2020-01-01", endDate: "2020-01-31" });
      expect(names(hit.body)).toEqual(["Alice"]);
      const miss = await call({ q: "70000 00001", startDate: "2020-02-01", endDate: "2020-02-28" });
      expect(names(miss.body)).toEqual([]);
    });

    it("status without dates still works", async () => {
      const { body } = await call({ status: "CANCELLED", q: "dftest" });
      expect(names(body)).toEqual(["Alice"]);
    });

    it("pagination total reflects all filters", async () => {
      const { body } = await call({ q: "dftest", status: "PENDING", startDate: "2020-02-01", endDate: "2020-05-31" });
      // Alice (Mar pending), Bob (Feb pending), Esha (1 May pending)
      expect(names(body)).toEqual(["Alice", "Bob", "Esha"]);
      expect(body.pagination.total).toBe(3);
    });
  });

  describe("customers without orders", () => {
    it("are listed with 0 orders and no last order when no date filter is used", async () => {
      const { body } = await call({ q: "carol" });
      expect(names(body)).toEqual(["Carol"]);
      expect(body.customers[0].orderCount).toBe(0);
      expect(body.customers[0].lastOrder).toBeNull();
    });

    it("never match a date filter (they have no orders to match)", async () => {
      const queries: Record<string, string>[] = [
        { startDate: "2000-01-01" },
        { endDate: "2100-12-31" },
        { startDate: "1970-01-01", endDate: "2100-12-31" },
      ];
      for (const query of queries) {
        const { body } = await call({ ...query, q: "carol" });
        expect(names(body)).toEqual([]);
      }
    });

    it("never match a status filter either", async () => {
      const { body } = await call({ status: "PENDING", q: "carol" });
      expect(names(body)).toEqual([]);
    });
  });

  describe("empty results", () => {
    it("returns an empty list with sensible pagination when nothing matches", async () => {
      const { status, body } = await call({ startDate: "2019-01-01", endDate: "2019-12-31", q: "dftest" });
      expect(status).toBe(200);
      expect(body.customers).toEqual([]);
      expect(body.pagination.total).toBe(0);
      expect(body.pagination.totalPages).toBe(1);
    });

    it("returns an empty list when the search text matches nobody", async () => {
      const { body } = await call({ q: "zzzz-no-such-customer", startDate: "2020-01-01" });
      expect(body.customers).toEqual([]);
      expect(body.pagination.total).toBe(0);
    });

    it("returns an empty list for a far-future range", async () => {
      const { body } = await call({ startDate: "2099-01-01", endDate: "2099-12-31", q: "dftest" });
      expect(body.customers).toEqual([]);
    });
  });

  describe("invalid dates (HTTP 400)", () => {
    it.each(["2020-13-01", "2020-02-30", "abc", "2020/01/01", "01-02-2020", "20200101", "2020-1-1", "1960-01-01"])(
      "rejects startDate=%s",
      async (startDate) => {
        const { status, body } = await call({ startDate });
        expect(status).toBe(400);
        expect(body.fields?.startDate).toBeDefined();
      }
    );

    it("rejects an invalid endDate", async () => {
      const { status, body } = await call({ endDate: "2020-02-30" });
      expect(status).toBe(400);
      expect(body.fields?.endDate).toBeDefined();
    });

    it("rejects an invalid date even when other filters are valid", async () => {
      const { status } = await call({ q: "alice", status: "PENDING", startDate: "nope" });
      expect(status).toBe(400);
    });

    it("treats empty date values as 'no filter' (HTTP 200)", async () => {
      const { status, body } = await call({ startDate: "", endDate: "", q: "dftest" });
      expect(status).toBe(200);
      expect(names(body)).toEqual(["Alice", "Bob", "Carol", "Dev", "Esha"]);
    });
  });

  describe("start date later than end date (HTTP 400)", () => {
    it("is rejected with a clear message on endDate", async () => {
      const { status, body } = await call({ startDate: "2020-03-01", endDate: "2020-02-01" });
      expect(status).toBe(400);
      expect(body.fields?.endDate).toBe("End date must be on or after the start date.");
    });

    it("one day too early is still rejected, same day is accepted", async () => {
      expect((await call({ startDate: "2020-02-02", endDate: "2020-02-01" })).status).toBe(400);
      expect((await call({ startDate: "2020-02-01", endDate: "2020-02-01" })).status).toBe(200);
    });
  });
});
