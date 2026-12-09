import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, unauthorized, jsonError } from "@/lib/session";
import { idParamSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/customers/42 - profile + full order history (newest first). */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return unauthorized();

  const { id: rawId } = await context.params;
  const parsedId = idParamSchema.safeParse(rawId);
  if (!parsedId.success) return jsonError(400, "Customer id must be a positive whole number.");

  try {
    const customer = await prisma.customer.findUnique({
      where: { id: parsedId.data },
      include: { orders: { orderBy: { createdAt: "desc" } } },
    });
    if (!customer) return jsonError(404, "Customer not found.");

    const orders = customer.orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: Number(order.totalAmount),
      itemsSummary: order.itemsSummary,
      placedAt: order.createdAt.toISOString(),
    }));

    const count = (status: string) => orders.filter((o) => o.status === status).length;
    // "Total spent" only counts delivered orders (cancelled/pending money is not collected).
    const totalSpent = orders
      .filter((o) => o.status === "DELIVERED")
      .reduce((sum, o) => sum + o.totalAmount, 0);

    return NextResponse.json({
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        email: customer.email,
        address: customer.address,
        joinedAt: customer.createdAt.toISOString(),
      },
      stats: {
        totalOrders: orders.length,
        pendingOrders: count("PENDING"),
        deliveredOrders: count("DELIVERED"),
        cancelledOrders: count("CANCELLED"),
        totalSpent: Math.round(totalSpent * 100) / 100,
      },
      orders,
    });
  } catch (error) {
    console.error("Customer detail failed:", error);
    return jsonError(500, "Could not load the customer.");
  }
}
