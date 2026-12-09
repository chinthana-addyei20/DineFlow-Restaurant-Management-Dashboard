import bcrypt from "bcrypt";

const SALT_ROUNDS = 12;

// A real bcrypt hash of a throw-away string. When a login email does not exist we still
// compare against this, so the response time does not reveal which emails are registered.
const DUMMY_HASH = "$2b$12$/Dq49I4sQR5Jb4pyWrcXFu8vDyUS2e43HwyhXxGyCM7jHlrX0HRMO";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  return bcrypt.compare(password, hash ?? DUMMY_HASH).then((ok) => ok && Boolean(hash));
}
