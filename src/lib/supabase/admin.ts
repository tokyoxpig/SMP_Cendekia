import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

// Klien dengan kunci rahasia. HANYA untuk operasi akun di Supabase Auth
// (membuat, menonaktifkan, mengganti kata sandi) yang dilakukan admin (R-01).
// Jangan dipakai untuk membaca/menulis data pembelajaran: gunakan createClient()
// agar RLS dan log audit tetap mencatat siapa pelakunya.
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !secret) {
    throw new Error("SUPABASE_SECRET_KEY belum diisi di .env.local. Lihat README.");
  }
  return createClient(SUPABASE_URL, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
