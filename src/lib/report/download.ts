import "server-only";
import { zipSync } from "fflate";
import { createClient } from "@/lib/supabase/server";
import { weekRangeWib } from "@/lib/format";
import { getReportData, parseSections, type Period } from "@/lib/report/data";
import { renderStudentPdf, reportFileName } from "@/lib/report/pdf";
import { loadSchoolLogo } from "@/lib/pdf/writer";

// Unduhan ringkasan laporan (US-23): satu siswa = PDF, satu kelas = ZIP berisi
// satu PDF per siswa. Pemanggil sudah memastikan hak akses ke kelas ini.

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function readPeriod(params: URLSearchParams): Period | { error: string } {
  if (params.get("periode") !== "rentang") return weekRangeWib();
  const start = params.get("dari") ?? "";
  const end = params.get("sampai") ?? "";
  if (!DAY.test(start) || !DAY.test(end)) return { error: "Isi tanggal awal dan akhir periode." };
  if (start > end) return { error: "Tanggal awal harus sebelum tanggal akhir." };
  return { start, end };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function reportResponse(classId: string, params: URLSearchParams) {
  const period = readPeriod(params);
  if ("error" in period) return new Response(period.error, { status: 400 });
  const sections = parseSections(params.getAll("seksi"));
  if (!sections.length) return new Response("Pilih minimal satu seksi laporan.", { status: 400 });
  const siswa = params.get("siswa") ?? "semua";
  if (siswa !== "semua" && !UUID.test(siswa)) return new Response("Siswa tidak valid.", { status: 400 });

  const data = await getReportData(classId, siswa === "semua" ? "semua" : [siswa], period, sections);
  if (!data) return new Response("Kelas atau siswa tidak ditemukan.", { status: 404 });

  const logo = await loadSchoolLogo();
  const used = new Set<string>();
  const files = await Promise.all(
    data.students.map(async (s) => {
      // Dua siswa bernama sama tidak boleh saling menimpa di dalam ZIP
      let name = reportFileName("ringkasan", data.kelas, s.nama);
      for (let n = 2; used.has(name); n++) name = reportFileName("ringkasan", data.kelas, s.nama, String(n));
      used.add(name);
      return { name: `${name}.pdf`, bytes: await renderStudentPdf(data, s, logo) };
    }),
  );

  // Pembuatan laporan dicatat di log aktivitas (R-28, TR-06)
  const supabase = await createClient();
  await supabase.rpc("log_event", {
    p_entity: "laporan",
    p_record: classId,
    p_data: {
      kelas: data.kelas,
      cakupan: siswa === "semua" ? `semua siswa (${data.students.length})` : data.students[0].nama,
      periode: `${period.start} sampai ${period.end}`,
      seksi: sections.join(", "),
    },
  });

  const single = siswa !== "semua" && files.length === 1;
  const body = single
    ? files[0].bytes
    : zipSync(Object.fromEntries(files.map((f) => [f.name, f.bytes])), { level: 6 });
  const filename = single ? files[0].name : `${reportFileName("ringkasan", data.kelas, period.start, period.end)}.zip`;
  return new Response(body as BodyInit, {
    headers: {
      "Content-Type": single ? "application/pdf" : "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
