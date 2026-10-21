import type { NextRequest } from "next/server";
import { getViewer } from "@/lib/auth/dal";
import { getActiveClass, getHomeroomRecap, getWaliClasses } from "@/lib/data/homeroom";
import { addCount, emptyCount, hadirPercent } from "@/lib/attendance";
import { csvLine, csvResponse, nisnCell } from "@/lib/csv-export";

// Ekspor rekap kelas untuk wali kelas (US-13, US-20): semua mapel di kelas itu.
// Per mapel: rata-rata tugas, rata-rata kuis, dan persentase kehadiran; lalu
// total presensi semua mapel. Tanpa nilai akhir (R-24). Hanya wali kelas itu.
export async function GET(_request: NextRequest, ctx: RouteContext<"/guru/wali/[classId]/nilai/unduh">) {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "guru") return new Response("Tidak diizinkan", { status: 403 });
  const { classId } = await ctx.params;
  if (!(await getWaliClasses(viewer.id)).some((c) => c.id === classId)) return new Response("Tidak diizinkan", { status: 403 });

  const [kelas, { students, subjects, grades, attendance }] = await Promise.all([getActiveClass(classId), getHomeroomRecap(classId)]);
  const num = (v: number | string | null | undefined) => (v === null || v === undefined ? "" : Number(v));

  const lines = [
    csvLine([
      "NISN",
      "Nama",
      ...subjects.flatMap((s) => [`${s.subject.nama} - rata-rata tugas`, `${s.subject.nama} - rata-rata kuis`, `${s.subject.nama} - kehadiran (%)`]),
      "Hadir",
      "Sakit",
      "Izin",
      "Alpa",
      "Pertemuan",
      "Kehadiran semua mapel (%)",
    ]),
  ];
  for (const st of students) {
    const total = emptyCount();
    const perSubject = subjects.flatMap((s) => {
      const g = grades.get(`${st.id}:${s.taId}`);
      const p = attendance.get(`${st.id}:${s.taId}`);
      if (p) addCount(total, p);
      return [num(g?.nilai_tugas), num(g?.nilai_kuis), p?.total ? (hadirPercent(p) ?? "") : ""];
    });
    lines.push(
      csvLine([
        { raw: nisnCell(st.nomor_induk) },
        st.full_name,
        ...perSubject,
        total.hadir,
        total.sakit,
        total.izin,
        total.alpa,
        total.total,
        total.total ? (hadirPercent(total) ?? "") : "",
      ]),
    );
  }
  return csvResponse(lines, `rekap-kelas-${kelas?.nama ?? "wali"}.csv`);
}
