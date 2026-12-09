import { SignJWT, jwtVerify } from "jose";

/**
 * JWT helpers. These work in both the Node runtime (API routes) and the
 * Edge runtime (middleware), which is why we use "jose".
 */

export const SESSION_COOKIE = "dineflow_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionPayload = {
  userId: number;
  email: string;
  name: string;
};

function getKey(secret: string | undefined = process.env.JWT_SECRET): Uint8Array {
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET is missing or shorter than 32 characters. Check your .env file.");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(
  payload: SessionPayload,
  options: { secret?: string; expiresInSeconds?: number } = {}
): Promise<string> {
  const key = getKey(options.secret);
  const expires = options.expiresInSeconds ?? SESSION_MAX_AGE_SECONDS;
  return new SignJWT({ email: payload.email, name: payload.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.userId))
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expires)
    .sign(key);
}

/** Returns the session, or null if the token is missing, tampered with, or expired. */
export async function verifySession(
  token: string | undefined | null,
  secret?: string
): Promise<SessionPayload | null> {
  if (!token) return null;
  const key = getKey(secret); // a missing secret is a setup error, so let it throw
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    const userId = Number(payload.sub);
    if (
      !Number.isInteger(userId) ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string"
    ) {
      return null;
    }
    return { userId, email: payload.email, name: payload.name };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true, // JavaScript in the browser cannot read this cookie
    sameSite: "lax" as const, // not sent on cross-site POST requests (CSRF protection)
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
