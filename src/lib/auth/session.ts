import { SignJWT, jwtVerify } from "jose";
import { isRole, type Role } from "@/lib/roles";

// Sesi login (TR-03): JWT buatan server di cookie httpOnly, berlaku 7 hari dan
// boleh dipakai di beberapa perangkat (R-08). Isinya hanya penanda pengguna;
// status akun tetap diperiksa ke database di setiap permintaan (dal.ts).
// Dipakai juga oleh proxy, jadi berkas ini tidak boleh mengimpor modul server-only.

export const SESSION_COOKIE = "sesi";
export const SESSION_DAYS = 7;

export type SessionClaims = { sub: string; role: Role; sa: boolean; iat: number };

function secretKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET belum diisi (minimal 32 karakter) di .env.local");
  return new TextEncoder().encode(secret);
}

export async function signSession(user: { id: string; role: Role; isSuperAdmin: boolean }, issuedAt = new Date()) {
  return new SignJWT({ role: user.role, sa: user.isSuperAdmin })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt(Math.floor(issuedAt.getTime() / 1000))
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || !isRole(payload.role) || typeof payload.iat !== "number") return null;
    return { sub: payload.sub, role: payload.role, sa: payload.sa === true, iat: payload.iat };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    // HTTPS wajib di produksi; COOKIE_SECURE=0 hanya untuk uji di jaringan lokal tanpa HTTPS
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "0",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}
