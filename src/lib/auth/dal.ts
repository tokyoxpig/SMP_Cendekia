import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { homeFor, isRole, type Role } from "@/lib/roles";

export type Viewer = {
  id: string;
  role: Role;
  fullName: string;
  username: string;
  // Super Admin = akun admin dengan penanda khusus, tetap di area /admin (R-06)
  isSuperAdmin: boolean;
};

// Data Access Layer: satu-satunya tempat membaca siapa pengguna yang login.
// cache() memastikan sesi hanya dibaca sekali per permintaan.
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name, username, is_active, deleted_at, is_super_admin")
    .eq("id", userId)
    .maybeSingle();

  // Akun yang dinonaktifkan Admin tidak boleh lagi mengakses (US-2, US-11)
  if (!profile || !profile.is_active || profile.deleted_at || !isRole(profile.role)) return null;

  return {
    id: profile.id,
    role: profile.role,
    fullName: profile.full_name,
    username: profile.username,
    isSuperAdmin: profile.role === "admin" && profile.is_super_admin === true,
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
