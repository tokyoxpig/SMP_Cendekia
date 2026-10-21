import "server-only";
import { cache } from "react";
import { db } from "@/lib/auth/dal";
import { toDbDate } from "@/lib/db/serialize";
import { getActiveSemester, namesById } from "@/lib/data/queries";
import type { HafalanEntry, Surah } from "@/lib/tahfiz";

// Pencatatan hafalan tahfiz (R-27). Bukan mata pelajaran: hanya sumber data
// laporan ke orang tua. RLS: ustadz kelas itu, wali kelas, dan admin.

export const getSurahList = cache(async (): Promise<Surah[]> => {
  return db((tx) => tx.surah.findMany({ select: { nomor: true, nama_latin: true, jumlah_ayat: true }, orderBy: { nomor: "asc" } }));
});

// Entri hafalan satu kelas (opsional: rentang tanggal dan satu siswa), terbaru dulu
export async function getHafalan(classId: string, opts: { from?: string; to?: string; studentIds?: string[] } = {}) {
  const surahs = await getSurahList();
  const entries = (await db((tx) =>
    tx.hafalan.findMany({
      where: {
        class_id: classId,
        tanggal: { ...(opts.from ? { gte: toDbDate(opts.from) } : {}), ...(opts.to ? { lte: toDbDate(opts.to) } : {}) },
        ...(opts.studentIds?.length ? { student_id: { in: opts.studentIds } } : {}),
      },
      select: {
        id: true, class_id: true, student_id: true, ustadz_id: true, tanggal: true, jenis: true,
        surah: true, ayat_mulai: true, ayat_selesai: true, predikat: true, catatan: true,
      },
      orderBy: [{ tanggal: "desc" }, { created_at: "desc" }],
    }),
  )) as HafalanEntry[];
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
  const rows = await db((tx) =>
    tx.tahfiz_assignments.findMany({
      where: { ustadz_id: ustadzId, classes: { semester_id: semester.id, deleted_at: null } },
      select: { classes: { select: { id: true, nama: true, tingkat: true } } },
    }),
  );
  return rows.map((r) => r.classes).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
});

// Ustadz per kelas (semester aktif), untuk halaman admin
export async function getTahfizAssignments(classIds: string[]) {
  if (!classIds.length) return new Map<string, { id: string; name: string }[]>();
  const rows = await db((tx) => tx.tahfiz_assignments.findMany({ where: { class_id: { in: classIds } }, select: { class_id: true, ustadz_id: true } }));
  const names = await namesById(rows.map((r) => r.ustadz_id));
  const byClass = new Map<string, { id: string; name: string }[]>();
  for (const r of rows) {
    const list = byClass.get(r.class_id) ?? [];
    list.push({ id: r.ustadz_id, name: names.get(r.ustadz_id) ?? "-" });
    byClass.set(r.class_id, list);
  }
  return byClass;
}
