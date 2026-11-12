import { HttpError } from "./api";
import { getSessionUser, hasRole } from "./auth";
import type { Role, SessionUser } from "./types";

/** Ambil pengguna sesi dan pastikan perannya diizinkan. */
export async function requireRole(roles: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError("Silakan masuk terlebih dahulu.", 401);
  if (!hasRole(user, roles)) throw new HttpError("Akses ditolak untuk peran ini.", 403);
  return user;
}

/** Khusus admin. */
export function requireAdmin(): Promise<SessionUser> {
  return requireRole(["admin"]);
}

/** Kasir maupun admin. */
export function requireStaff(): Promise<SessionUser> {
  return requireRole(["kasir", "admin"]);
}
