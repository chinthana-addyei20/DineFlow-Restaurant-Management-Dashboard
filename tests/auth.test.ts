import { describe, it, expect } from "vitest";
import { SignJWT } from "jose";
import bcrypt from "bcrypt";
import { signSession, verifySession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";

const secret = "test-secret-test-secret-test-secret-123456";
const user = { userId: 7, email: "user@example.com", name: "Test User" };

describe("JWT session", () => {
  it("signs and verifies a session", async () => {
    const token = await signSession(user, { secret });
    expect(await verifySession(token, secret)).toEqual(user);
  });

  it("returns null for a missing token", async () => {
    expect(await verifySession(undefined, secret)).toBeNull();
    expect(await verifySession("", secret)).toBeNull();
  });

  it("returns null for garbage", async () => {
    expect(await verifySession("not.a.jwt", secret)).toBeNull();
  });

  it("returns null when the token was signed with a different secret", async () => {
    const token = await signSession(user, { secret: "another-secret-another-secret-123456789" });
    expect(await verifySession(token, secret)).toBeNull();
  });

  it("returns null when the payload was tampered with", async () => {
    const token = await signSession(user, { secret });
    const [header, , signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "1", email: "admin@example.com", name: "Admin" })).toString("base64url");
    expect(await verifySession(`${header}.${forged}.${signature}`, secret)).toBeNull();
  });

  it("returns null for an expired token", async () => {
    const token = await signSession(user, { secret, expiresInSeconds: -60 });
    expect(await verifySession(token, secret)).toBeNull();
  });

  it("rejects tokens signed with a different algorithm", async () => {
    const key = new TextEncoder().encode(secret);
    const token = await new SignJWT({ email: user.email, name: user.name })
      .setProtectedHeader({ alg: "HS512" })
      .setSubject("7")
      .setExpirationTime("1h")
      .sign(key);
    expect(await verifySession(token, secret)).toBeNull();
  });

  it("returns null when required claims are missing", async () => {
    const key = new TextEncoder().encode(secret);
    const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(key);
    expect(await verifySession(token, secret)).toBeNull();
  });

  it("throws a clear error when the secret is too short", async () => {
    await expect(signSession(user, { secret: "short" })).rejects.toThrow(/JWT_SECRET/);
  });
});

describe("password hashing", () => {
  it("never stores the plain password and uses a random salt", async () => {
    const a = await hashPassword("Passw0rd123");
    const b = await hashPassword("Passw0rd123");
    expect(a).not.toContain("Passw0rd123");
    expect(a).toMatch(/^\$2[aby]\$12\$/);
    expect(a).not.toEqual(b);
  });

  it("verifies the correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("Passw0rd123");
    expect(await verifyPassword("Passw0rd123", hash)).toBe(true);
    expect(await verifyPassword("passw0rd123", hash)).toBe(false);
  });

  it("is interoperable with the native bcrypt package (cost 12, $2b$ hashes)", async () => {
    const mine = await hashPassword("Passw0rd123");
    expect(mine).toMatch(/^\$2b\$12\$/);
    expect(await bcrypt.compare("Passw0rd123", mine)).toBe(true);

    const theirs = await bcrypt.hash("Other1Pass", 12);
    expect(await verifyPassword("Other1Pass", theirs)).toBe(true);
    expect(await verifyPassword("Wrong1Pass", theirs)).toBe(false);
  });

  it("returns false (not an error) when the user does not exist", async () => {
    expect(await verifyPassword("anything", undefined)).toBe(false);
    expect(await verifyPassword("dummy-password-for-timing", null)).toBe(false);
  });
});
