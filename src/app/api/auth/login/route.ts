import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { signSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { loginSchema, fieldErrors } from "@/lib/validation";
import { jsonError } from "@/lib/session";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "Request body must be valid JSON.");
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "Please fix the highlighted fields.", fieldErrors(parsed.error));
  }
  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    const passwordOk = await verifyPassword(password, user?.passwordHash);

    // Same message for "no such email" and "wrong password" so attackers cannot
    // discover which emails are registered.
    if (!user || !passwordOk) return jsonError(401, "Invalid email or password.");

    const token = await signSession({ userId: user.id, email: user.email, name: user.name });
    const response = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email },
    });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    console.error("Login failed:", error);
    return jsonError(500, "Something went wrong. Please try again.");
  }
}
