import "server-only";
import { getViewer } from "@/lib/auth/dal";
import { withUser } from "@/lib/db";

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
  const viewer = await getViewer();
  if (!viewer) return;
  try {
    await withUser(viewer.id, (tx) => tx.$executeRaw`select public.log_activity(${kind}, ${ref ?? null}::uuid)`);
  } catch {
    // abaikan
  }
}

export async function getMyActivity(limit = 8): Promise<ActivityEntry[]> {
  const viewer = await getViewer();
  if (!viewer) return [];
  const rows = await withUser(viewer.id, (tx) =>
    tx.activity_log.findMany({
      select: { id: true, kind: true, ref_id: true, ta_id: true, title: true, created_at: true },
      orderBy: { created_at: "desc" },
      take: limit,
    }),
  );
  return rows as ActivityEntry[];
}
