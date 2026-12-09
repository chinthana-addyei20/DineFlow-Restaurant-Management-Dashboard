import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, unauthorized, jsonError } from "@/lib/session";

export const dynamic = "force-dynamic";

/** The four summary-card numbers. Every value is counted live from PostgreSQL. */
export async function GET() {
  const session = await getSession();
  if (!session) return unauthorized();

  try {
    const [totalOrders, pendingOrders, deliveredOrders, totalCustomers] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.count({ where: { status: "DELIVERED" } }),
      prisma.customer.count(),
    ]);
    return NextResponse.json({ totalOrders, pendingOrders, deliveredOrders, totalCustomers });
  } catch (error) {
    console.error("Summary failed:", error);
    return jsonError(500, "Could not load the summary.");
  }
}
