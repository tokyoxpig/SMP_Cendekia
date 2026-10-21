import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester, namesById } from "@/lib/data/queries";
import type { HafalanEntry, Surah } from "@/lib/tahfiz";

// Pencatatan hafalan tahfiz (R-27). Bukan mata pelajaran: hanya sumber data
// laporan ke orang tua. RLS: ustadz kelas itu, wali kelas, dan admin.

export const getSurahList = cache(async (): Promise<Surah[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("surah").select("nomor, nama_latin, jumlah_ayat").order("nomor");
  return (data ?? []) as Surah[];
});

// Entri hafalan satu kelas (opsional: rentang tanggal dan satu siswa), terbaru dulu
export async function getHafalan(classId: string, opts: { from?: string; to?: string; studentIds?: string[] } = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("hafalan")
    .select("id, class_id, student_id, ustadz_id, tanggal, jenis, surah, ayat_mulai, ayat_selesai, predikat, catatan")
    .eq("class_id", classId)
    .order("tanggal", { ascending: false })
    .order("created_at", { ascending: false });
  if (opts.from) query = query.gte("tanggal", opts.from);
  if (opts.to) query = query.lte("tanggal", opts.to);
  if (opts.studentIds?.length) query = query.in("student_id", opts.studentIds);
  const [{ data }, surahs] = await Promise.all([query, getSurahList()]);
  const entries = (data ?? []) as HafalanEntry[];
  const names = await namesById(entries.flatMap((e) => [e.student_id, e.ustadz_id]));
  const surahName = new Map(surahs.map((s) => [s.nomor, s.nama_latin]));
  return entries.map((e) => ({
    ...e,
    studentName: names.get(e.student_id),
    ustadzName: names.get(e.ustadz_id),
    surahName: surahName.get(e.surah),
  }));
}

export type TahfizClass = { id: string; nama: string; tingkat: number };

// Kelas yang ditugaskan kepada ustadz ini pada semester aktif
export const getUstadzClasses = cache(async (ustadzId: string): Promise<TahfizClass[]> => {
  const semester = await getActiveSemester();
  if (!semester) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("tahfiz_assignments")
    .select("class:classes!inner(id, nama, tingkat, semester_id, deleted_at)")
    .eq("ustadz_id", ustadzId)
    .eq("class.semester_id", semester.id)
    .is("class.deleted_at", null);
  type Row = { class: TahfizClass };
  return ((data ?? []) as unknown as Row[]).map((r) => ({ id: r.class.id, nama: r.class.nama, tingkat: r.class.tingkat })).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
});

// Ustadz per kelas (semester aktif), untuk halaman admin
export async function getTahfizAssignments(classIds: string[]) {
  if (!classIds.length) return new Map<string, { id: string; name: string }[]>();
  const supabase = await createClient();
  const { data } = await supabase.from("tahfiz_assignments").select("class_id, ustadz_id").in("class_id", classIds);
  const rows = (data ?? []) as { class_id: string; ustadz_id: string }[];
  const names = await namesById(rows.map((r) => r.ustadz_id));
  const byClass = new Map<string, { id: string; name: string }[]>();
  for (const r of rows) {
    const list = byClass.get(r.class_id) ?? [];
    list.push({ id: r.ustadz_id, name: names.get(r.ustadz_id) ?? "-" });
    byClass.set(r.class_id, list);
  }
  return byClass;
}
