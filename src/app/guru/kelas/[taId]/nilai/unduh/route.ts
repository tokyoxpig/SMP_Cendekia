import type { NextRequest } from "next/server";
import { getViewer } from "@/lib/auth/dal";
import { getGradebook } from "@/lib/data/gradebook";

function csvCell(value: unknown) {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Unduhan buku nilai dalam CSV (dibuka di Excel). Hanya guru pengampu.
export async function GET(_request: NextRequest, ctx: RouteContext<"/guru/kelas/[taId]/nilai/unduh">) {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "guru") return new Response("Tidak diizinkan", { status: 403 });
  const { taId } = await ctx.params;
  const { course, columns, rows } = await getGradebook(taId);
  if (course.teacher_id !== viewer.id) return new Response("Tidak diizinkan", { status: 403 });

  const header = ["Nama", "NIS", ...columns.map((c) => `${c.kind === "tugas" ? "Tugas" : "Kuis"}: ${c.title}`), "Rata tugas", "Rata kuis", "Nilai akhir"];
  const lines = [header.map(csvCell).join(";")];
  for (const row of rows) {
    lines.push(
      [
        row.student.full_name,
        row.student.nomor_induk ?? "",
        ...row.cells.map((c) => (c.value === null ? "" : String(c.value).replace(".", ","))),
        row.recap?.nilai_tugas ?? "",
        row.recap?.nilai_kuis ?? "",
        row.recap?.nilai_akhir ?? "",
      ]
        .map((v) => (typeof v === "number" ? String(v).replace(".", ",") : v))
        .map(csvCell)
        .join(";"),
    );
  }
  const filename = `nilai-${course.subject.kode}-${course.class.nama}.csv`.toLowerCase();
  // BOM agar Excel membaca UTF-8 dengan benar; pemisah titik koma untuk Excel berbahasa Indonesia
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
