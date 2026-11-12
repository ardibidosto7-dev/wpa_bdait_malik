import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Role, SessionUser } from "./types";

export const SESSION_COOKIE = "bdm_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const DEV_SECRET = "dev-secret-cafe-bdait-malik-jangan-dipakai-di-produksi";

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (value && value.length >= 16) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET belum diatur (minimal 16 karakter).");
  }
  return DEV_SECRET;
}

/* ───────────────────────────── PIN ─────────────────────────────────────── */

export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(pin, salt, 32);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const derived = scryptSync(pin, Buffer.from(saltHex, "hex"), expected.length);
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

/* ───────────────────────────── sesi ────────────────────────────────────── */

type TokenPayload = SessionUser & { exp: number };

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function sign(data: string): string {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

export function createSessionToken(user: SessionUser): string {
  const payload: TokenPayload = { ...user, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS };
  const body = base64url(JSON.stringify(payload));
  return `v1.${body}.${sign(body)}`;
}

export function readSessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const [version, body, signature] = token.split(".");
  if (version !== "v1" || !body || !signature) return null;

  let expected: string;
  try {
    expected = sign(body);
  } catch {
    // AUTH_SECRET belum diatur di produksi: anggap belum masuk.
    return null;
  }

  if (
    expected.length !== signature.length ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if (!payload.exp || payload.exp * 1000 < Date.now()) return null;
    return {
      id: payload.id,
      name: payload.name,
      username: payload.username,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export const SESSION_MAX_AGE = SESSION_TTL_SECONDS;

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  return readSessionToken(store.get(SESSION_COOKIE)?.value);
}

export function hasRole(user: SessionUser | null, roles: Role[]): boolean {
  return Boolean(user && roles.includes(user.role));
}
