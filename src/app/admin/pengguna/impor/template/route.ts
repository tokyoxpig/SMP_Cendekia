import type { NextRequest } from "next/server";
import { db, requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/queries";
import { csvCell } from "@/lib/import/csv";

// Template CSV impor akun (US-03). Pemisah titik koma (bawaan Excel berbahasa
// Indonesia) dan BOM UTF-8 agar huruf tetap benar saat dibuka di Excel. Contoh
// kelas memakai nama kelas yang benar-benar ada di semester aktif.
export async function GET(request: NextRequest) {
  await requireRole("admin");
  const guru = request.nextUrl.searchParams.get("jenis") === "guru";

  let rows: string[][];
  if (guru) {
    rows = [
      ["nama", "nip", "jenis_kelamin"],
      ["Najwa Amalia", "198701012010012001", "P"],
      ["Hendra Saputra", "", "L"],
    ];
  } else {
    const semester = await getActiveSemester();
    const classes = semester
      ? await db((tx) => tx.classes.findMany({ where: { semester_id: semester.id, deleted_at: null }, select: { nama: true }, orderBy: { nama: "asc" }, take: 2 }))
      : [];
    const kelas1 = classes[0]?.nama ?? "VII-A";
    const kelas2 = classes[1]?.nama ?? kelas1;
    rows = [
      ["nama", "nisn", "kelas", "nama_wali", "wa_wali", "jenis_kelamin"],
      ["Ahmad Fauzi", "0091234561", kelas1, "Teuku Fauzi", "081234567890", "L"],
      ["Siti Rahmah", "", kelas2, "Cut Aminah", "6281298765432", "P"],
    ];
  }
  const csv = "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="template-impor-${guru ? "guru" : "siswa"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
