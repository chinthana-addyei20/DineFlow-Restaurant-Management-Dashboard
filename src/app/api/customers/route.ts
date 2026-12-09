import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, unauthorized, jsonError } from "@/lib/session";
import { customerQuerySchema, fieldErrors } from "@/lib/validation";
import { buildCustomerWhere } from "@/lib/search";

export const dynamic = "force-dynamic";

/**
 * GET /api/customers?q=priya&status=PENDING&startDate=2026-03-01&endDate=2026-03-31&page=1&pageSize=10
 * startDate / endDate are YYYY-MM-DD, inclusive, and filter on the ORDER creation date.
 */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return unauthorized();

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = customerQuerySchema.safeParse(params);
  if (!parsed.success) {
    return jsonError(400, "Invalid query parameters.", fieldErrors(parsed.error));
  }
  const { q, status, startDate, endDate, page, pageSize } = parsed.data;
  const where = buildCustomerWhere({ q, status, startDate, endDate });

  try {
    const [total, rows] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({
        where,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          _count: { select: { orders: true } },
          orders: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { orderNumber: true, status: true, createdAt: true },
          },
        },
      }),
    ]);

    const customers = rows.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email,
      orderCount: row._count.orders,
      lastOrder: row.orders[0]
        ? {
            orderNumber: row.orders[0].orderNumber,
            status: row.orders[0].status,
            placedAt: row.orders[0].createdAt.toISOString(),
          }
        : null,
    }));

    return NextResponse.json({
      customers,
      pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    });
  } catch (error) {
    console.error("Customer list failed:", error);
    return jsonError(500, "Could not load customers.");
  }
}
