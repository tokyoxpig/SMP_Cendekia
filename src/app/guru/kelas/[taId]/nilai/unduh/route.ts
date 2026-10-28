import type { NextRequest } from "next/server";
import { getViewer } from "@/lib/auth/dal";
import { getGradebook } from "@/lib/data/gradebook";
import { hadirPercent } from "@/lib/attendance";
import { csvLine, csvResponse, nisnCell } from "@/lib/csv-export";

// Ekspor rekap nilai satu ruang mapel ke CSV (US-13). Hanya guru pengampu.
// Kolom: NISN, nama, nilai tiap tugas dan kuis, rata-rata tugas, rata-rata kuis,
// dan rekap presensi. Tanpa kolom nilai akhir (R-24).
export async function GET(_request: NextRequest, ctx: RouteContext<"/guru/kelas/[taId]/nilai/unduh">) {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "guru") return new Response("Tidak diizinkan", { status: 403 });
  const { taId } = await ctx.params;
  const { course, columns, rows } = await getGradebook(taId);
  if (course.teacher_id !== viewer.id) return new Response("Tidak diizinkan", { status: 403 });

  const lines = [
    csvLine([
      "NISN",
      "Nama",
      ...columns.map((c) => `${c.kind === "tugas" ? "Tugas" : "Kuis"}: ${c.title}`),
      "Rata-rata tugas",
      "Rata-rata kuis",
      "Hadir",
      "Sakit",
      "Izin",
      "Alpa",
      "Pertemuan",
      "Kehadiran (%)",
    ]),
  ];
  for (const row of rows) {
    const p = row.presence;
    lines.push(
      csvLine([
        { raw: nisnCell(row.student.nomor_induk) },
        row.student.full_name,
        ...row.cells.map((c) => (c.state === "dibebaskan" ? "dibebaskan" : c.value === null ? "" : Number(c.value))),
        row.recap?.nilai_tugas === null || row.recap?.nilai_tugas === undefined ? "" : Number(row.recap.nilai_tugas),
        row.recap?.nilai_kuis === null || row.recap?.nilai_kuis === undefined ? "" : Number(row.recap.nilai_kuis),
        p?.hadir ?? 0,
        p?.sakit ?? 0,
        p?.izin ?? 0,
        p?.alpa ?? 0,
        p?.total ?? 0,
        p?.total ? (hadirPercent(p) ?? "") : "",
      ]),
    );
  }
  return csvResponse(lines, `nilai-${course.subject.kode}-${course.class.nama}.csv`);
}
