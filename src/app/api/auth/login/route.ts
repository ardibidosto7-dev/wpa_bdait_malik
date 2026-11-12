import { HttpError, clientIp, fail, handleError, ok, rateLimit, readJson } from "@/lib/api";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, verifyPin } from "@/lib/auth";
import { hasDatabase, query } from "@/lib/db";
import type { Role } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { username?: string; pin?: string };

type UserRow = {
  id: number;
  name: string;
  username: string;
  role: Role;
  pin_hash: string;
  active: number;
};

export async function POST(request: Request) {
  try {
    if (!hasDatabase()) {
      return fail(
        "Database belum dikonfigurasi. Isi DB_HOST atau DATABASE_URL lalu jalankan db:migrate dan db:seed.",
        503,
      );
    }

    if (process.env.NODE_ENV === "production" && !process.env.AUTH_SECRET) {
      return fail(
        "AUTH_SECRET belum diatur di server. Tambahkan environment variable AUTH_SECRET lalu deploy ulang.",
        503,
      );
    }

    const ip = clientIp(request);
    if (!rateLimit(`login:${ip}`, 8, 5 * 60 * 1000)) {
      return fail("Terlalu banyak percobaan masuk. Tunggu beberapa menit.", 429);
    }

    const body = await readJson<Body>(request);
    const username = (body.username ?? "").trim().toLowerCase();
    const pin = (body.pin ?? "").trim();

    if (!username || !pin) throw new HttpError("Username dan PIN wajib diisi.", 400);

    const rows = await query<UserRow>(
      "SELECT id, name, username, role, pin_hash, active FROM users WHERE username = ? LIMIT 1",
      [username],
    );

    const user = rows[0];
    if (!user || !user.active || !verifyPin(pin, user.pin_hash)) {
      throw new HttpError("Username atau PIN salah.", 401);
    }

    const token = createSessionToken({
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
    });

    const response = ok({
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
    });

    response.cookies.set({
      name: SESSION_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });

    return response;
  } catch (error) {
    return handleError(error);
  }
}
