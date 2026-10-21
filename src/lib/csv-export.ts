import { csvCell } from "@/lib/import/csv";

// Berkas CSV untuk dibuka di Excel berbahasa Indonesia (US-13): pemisah titik koma,
// koma desimal, BOM UTF-8. Isi sel yang diawali = + - @ dinetralkan (csvCell).

// NISN ditulis sebagai ="0012345678" agar nol di depan tetap utuh di Excel
export function nisnCell(nisn: string | null | undefined) {
  return nisn ? `"=""${nisn.replace(/"/g, "")}"""` : "";
}

export function numberCell(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "";
  return String(Number(value)).replace(".", ",");
}

// cells: sel yang sudah jadi (mis. nisnCell) ditandai { raw }, sisanya teks/angka biasa
export function csvLine(cells: (string | number | null | undefined | { raw: string })[]) {
  return cells.map((c) => (c !== null && typeof c === "object" ? c.raw : typeof c === "number" ? numberCell(c) : csvCell(c))).join(";");
}

export function csvResponse(lines: string[], filename: string) {
  return new Response("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename.replace(/[^\w.-]+/g, "-").toLowerCase()}"`,
      "Cache-Control": "no-store",
    },
  });
}
