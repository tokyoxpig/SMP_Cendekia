import "server-only";
import { createClient } from "@/lib/supabase/server";

// Log aktivitas pengguna sendiri (blok "Aktivitas terakhir").
// Judul diambil di database lewat RPC log_activity, bukan dari isian browser.

export type ActivityKind =
  | "buka_mapel"
  | "buka_materi"
  | "buka_tugas"
  | "buka_kuis"
  | "buka_nilai"
  | "buka_presensi"
  | "kirim_tugas"
  | "kerjakan_kuis";

export type ActivityEntry = { id: number; kind: ActivityKind; ref_id: string | null; ta_id: string | null; title: string | null; created_at: string };

// Gagal mencatat tidak boleh mengganggu halaman, jadi galatnya diabaikan
export async function logActivity(kind: ActivityKind, ref?: string | null) {
  const supabase = await createClient();
  await supabase.rpc("log_activity", { p_kind: kind, p_ref: ref ?? null });
}

export async function getMyActivity(limit = 8): Promise<ActivityEntry[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("activity_log").select("id, kind, ref_id, ta_id, title, created_at").order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as ActivityEntry[];
}
