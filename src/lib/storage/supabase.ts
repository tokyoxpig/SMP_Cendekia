import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { StorageDriver } from "@/lib/storage";

// Driver Supabase Storage (pilot). Memakai kunci rahasia di server; hak akses
// sudah diperiksa aplikasi sebelum driver dipanggil. Ini satu-satunya tempat
// aplikasi masih memakai klien Supabase (TR-01: hanya untuk storage).
let client: ReturnType<typeof createClient> | null = null;

function storage() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY wajib diisi untuk STORAGE_DRIVER=supabase");
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client.storage;
}

export const supabaseDriver: StorageDriver = {
  async put(bucket, key, bytes, contentType) {
    const { error } = await storage().from(bucket).upload(key, bytes, { contentType, upsert: false });
    if (error) throw new Error(error.message);
  },
  async get(bucket, key) {
    const { data } = await storage().from(bucket).download(key);
    return data ? new Uint8Array(await data.arrayBuffer()) : null;
  },
  async remove(bucket, keys) {
    await storage().from(bucket).remove(keys);
  },
  async copy(bucket, from, to) {
    const { error } = await storage().from(bucket).copy(from, to);
    if (error) throw new Error(error.message);
  },
  async signedUrl(bucket, key, opts) {
    const { data } = await storage()
      .from(bucket)
      .createSignedUrl(key, opts.expiresIn ?? 1800, opts.downloadName ? { download: opts.downloadName } : undefined);
    return data?.signedUrl ?? null;
  },
};
