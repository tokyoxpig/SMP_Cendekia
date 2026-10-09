import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, assertSupabaseEnv } from "@/lib/env";

// Klien Supabase per permintaan. Setiap query membawa sesi pengguna
// yang sedang login, sehingga RLS di database ikut berlaku (TR-06).
export async function createClient() {
  // cookies() lebih dulu: saat prerender, bagian ini ditunda ke waktu request
  const cookieStore = await cookies();
  assertSupabaseEnv();

  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Dipanggil dari Server Component: penyegaran sesi ditangani proxy.
        }
      },
    },
  });
}
