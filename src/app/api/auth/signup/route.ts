import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { signSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { signupSchema, fieldErrors } from "@/lib/validation";
import { jsonError } from "@/lib/session";

const DUPLICATE_EMAIL = "An account with this email already exists";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "Request body must be valid JSON.");
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "Please fix the highlighted fields.", fieldErrors(parsed.error));
  }
  const { name, email, password } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return jsonError(409, DUPLICATE_EMAIL, { email: DUPLICATE_EMAIL });

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({ data: { name, email, passwordHash } });

    const token = await signSession({ userId: user.id, email: user.email, name: user.name });
    const response = NextResponse.json(
      { user: { id: user.id, name: user.name, email: user.email } },
      { status: 201 }
    );
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    // P2002 = unique constraint failed (two signups with the same email at the same moment)
    if ((error as { code?: string }).code === "P2002") {
      return jsonError(409, DUPLICATE_EMAIL, { email: DUPLICATE_EMAIL });
    }
    console.error("Signup failed:", error);
    return jsonError(500, "Something went wrong. Please try again.");
  }
}
