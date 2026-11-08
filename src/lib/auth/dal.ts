import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { withSystem, withUser, type Tx } from "@/lib/db";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { homeFor, isRole, type Role } from "@/lib/roles";
import { pgErrorOf } from "@/lib/db/errors";

export type Viewer = {
  id: string;
  role: Role;
  fullName: string;
  username: string;
  // Super Admin = akun admin dengan penanda khusus, tetap di area /admin (R-06)
  isSuperAdmin: boolean;
  // Masih memakai kata sandi awal dari Admin: tampilkan pengingat (US-15)
  mustChangePassword: boolean;
};

type SessionRow = {
  role: string;
  full_name: string;
  username: string;
  is_super_admin: boolean;
  is_active: boolean;
  password_changed_at: string | null;
  sessions_valid_after: string | null;
};

// Data Access Layer: satu-satunya tempat membaca siapa pengguna yang login.
// cache() memastikan sesi hanya dibaca sekali per permintaan. Status akun
// diperiksa ke database setiap kali, jadi akun yang dinonaktifkan atau dihapus
// langsung ditolak pada permintaan berikutnya (US-01), dan token yang terbit
// sebelum kata sandi diganti/direset tidak berlaku lagi.
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const store = await cookies();
  const claims = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!claims) return null;

  const [session] = await withSystem((tx) => tx.$queryRaw<SessionRow[]>`select * from private.session_lookup(${claims.sub}::uuid)`, { bacaSaja: true });
  if (!session || !session.is_active || !isRole(session.role)) return null;
  if (session.sessions_valid_after && claims.iat * 1000 < Date.parse(session.sessions_valid_after)) return null;

  return {
    id: claims.sub,
    role: session.role,
    fullName: session.full_name,
    username: session.username,
    isSuperAdmin: session.role === "admin" && session.is_super_admin,
    mustChangePassword: session.password_changed_at === null,
  };
});

// Wajib dipanggil di setiap halaman dan Server Action yang dilindungi (TR-02)
// Halaman yang dilindungi selalu berisi data per pengguna, jadi dirender saat permintaan.
// connection() memberi tahu Next.js hal itu sejak awal, sehingga nilai waktu
// (new Date()/Date.now()) di halaman tidak dianggap bagian dari prerender.
export async function requireRole(...roles: Role[]): Promise<Viewer> {
  await connection();
  const viewer = await getViewer();
  if (!viewer) redirect("/keluar");
  if (!roles.includes(viewer.role)) redirect(homeFor(viewer.role));
  return viewer;
}

// Pengelolaan akun Admin hanya untuk Super Admin (US-16)
export async function requireSuperAdmin(): Promise<Viewer> {
  const viewer = await requireRole("admin");
  if (!viewer.isSuperAdmin) redirect("/admin");
  return viewer;
}

// Query database sebagai pengguna yang login; RLS berlaku penuh (TR-04)
// ID di alamat yang bukan UUID (mis. /siswa/materi/abc) ditolak database dengan 22P02;
// itu berarti halamannya tidak ada (404), bukan kesalahan server.
function idTidakValid(error: unknown) {
  const e = pgErrorOf(error);
  return (e?.code === "22P02" || e?.code === "P2007") && /uuid/i.test(e.message ?? "");
}

export async function db<T>(fn: (tx: Tx) => Promise<T>, opts?: { timeout?: number }) {
  const viewer = await getViewer();
  if (!viewer) redirect("/keluar");
  try {
    return await withUser(viewer.id, fn, opts);
  } catch (error) {
    if (idTidakValid(error)) notFound();
    throw error;
  }
}
