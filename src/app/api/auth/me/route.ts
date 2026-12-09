import { NextResponse } from "next/server";
import { getSession, unauthorized } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) return unauthorized();
  return NextResponse.json({
    user: { id: session.userId, name: session.name, email: session.email },
  });
}
