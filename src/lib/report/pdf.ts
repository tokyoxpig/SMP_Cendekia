import "server-only";
import { PDFDocument, StandardFonts, type PDFImage } from "pdf-lib";
import { MARGIN, MUTED, Writer, letterhead, pageFooter, toWinAnsi } from "@/lib/pdf/writer";
import { formatDate, formatScore, formatTime } from "@/lib/format";
import { addCount, emptyCount, hadirPercent, type AttendanceCount } from "@/lib/attendance";
import { JENIS_HAFALAN, describeAyat } from "@/lib/tahfiz";
import type { ReportData, StudentReport } from "@/lib/report/data";

// PDF ringkasan laporan dibuat di server dengan pdf-lib, tanpa layanan berbayar (TR-11).
// Nama surah ditulis dengan huruf Latin.

function header(w: Writer, data: ReportData, student: StudentReport, logo: PDFImage | null) {
  letterhead(w, { school: data.sekolah, title: "Ringkasan Perkembangan Siswa", subtitle: `Semester ${data.semester}`, logo });

  const identity: [string, string][] = [
    ["Nama siswa", student.nama],
    ["NISN", student.nisn ?? "-"],
    ["Kelas", data.kelas],
    ["Wali kelas", data.waliKelas ?? "-"],
    ["Periode", `${formatDate(data.period.start)} sampai ${formatDate(data.period.end)}`],
  ];
  for (const [label, value] of identity) {
    w.text(label, { size: 10, color: MUTED });
    w.text(value, { x: MARGIN + 90, size: 10, bold: label === "Nama siswa" });
    w.y -= 15;
  }
}

function presensiSection(w: Writer, s: StudentReport) {
  w.heading("Presensi");
  const total = s.presensi.reduce((sum, p) => addCount(sum, p.count), emptyCount());
  if (!total.total) {
    w.paragraph("Belum ada pertemuan yang tercatat pada periode ini.");
    return;
  }
  const pct = (c: AttendanceCount) => (c.total ? `${hadirPercent(c)}%` : "-");
  const row = (name: string, c: AttendanceCount) => [name, String(c.hadir), String(c.sakit), String(c.izin), String(c.alpa), pct(c)];
  w.table(
    [
      { header: "Mata pelajaran", width: 4 },
      { header: "Hadir", width: 1.1, align: "center" },
      { header: "Sakit", width: 1.1, align: "center" },
      { header: "Izin", width: 1.1, align: "center" },
      { header: "Alpa", width: 1.1, align: "center" },
      { header: "Kehadiran", width: 1.5, align: "center" },
    ],
    [...s.presensi.filter((p) => p.count.total).map((p) => row(p.mapel, p.count)), row("Semua mapel", total)],
    true,
  );
  w.paragraph("Kehadiran = jumlah Hadir dibagi jumlah pertemuan. Sakit dan Izin tidak dihitung hadir.", 8);
}

function nilaiSection(w: Writer, s: StudentReport) {
  w.heading("Tugas dan kuis");
  if (!s.items.length) {
    w.paragraph("Tidak ada tugas dengan tenggat atau kuis yang ditutup pada periode ini.");
    return;
  }
  w.table(
    [
      { header: "Mata pelajaran", width: 2.6 },
      { header: "Jenis", width: 1 },
      { header: "Judul", width: 3.6 },
      { header: "Tenggat/tutup", width: 1.9 },
      { header: "Nilai", width: 2.1, align: "right" },
    ],
    s.items.map((i) => [
      i.mapel,
      i.jenis,
      i.judul,
      `${formatDate(i.waktu)} ${formatTime(i.waktu)}`,
      i.nilai !== null ? `${formatScore(i.nilai)}${i.status ? ` (${i.status})` : ""}` : i.status,
    ]),
  );
  const avg = (jenis: "Tugas" | "Kuis") => {
    const xs = s.items.filter((i) => i.jenis === jenis && i.nilai !== null).map((i) => i.nilai as number);
    return xs.length ? formatScore(Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10) : "-";
  };
  w.paragraph(`Rata-rata tugas: ${avg("Tugas")}. Rata-rata kuis: ${avg("Kuis")}. Yang menunggu penilaian belum dihitung.`, 9);
}

function hafalanSection(w: Writer, s: StudentReport) {
  w.heading("Hafalan Al-Qur'an");
  if (!s.hafalan.length) {
    w.paragraph("Belum ada setoran yang tercatat pada periode ini.");
    return;
  }
  w.table(
    [
      { header: "Tanggal", width: 1.6 },
      { header: "Jenis", width: 1.5 },
      { header: "Surah dan ayat", width: 2.6 },
      { header: "Predikat", width: 1.6 },
      { header: "Catatan", width: 3.2 },
    ],
    s.hafalan.map((h) => [formatDate(h.tanggal), JENIS_HAFALAN[h.jenis], describeAyat(h), h.predikat, h.catatan ?? "-"]),
  );
}

function catatanSection(w: Writer, s: StudentReport) {
  w.heading("Catatan wali kelas");
  w.paragraph(s.catatan ?? "Belum ada catatan.");
}

export async function renderStudentPdf(data: ReportData, student: StudentReport, logoPng: Uint8Array | null) {
  const doc = await PDFDocument.create();
  doc.setTitle(toWinAnsi(`Ringkasan ${student.nama} ${data.kelas}`));
  doc.setAuthor(toWinAnsi(data.sekolah));
  doc.setCreator("LMS Cendekia");
  const [font, bold] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold)]);
  const logo = logoPng ? await doc.embedPng(logoPng) : null;

  const w = new Writer(doc, font, bold);
  header(w, data, student, logo);
  if (data.sections.includes("presensi")) presensiSection(w, student);
  if (data.sections.includes("nilai")) nilaiSection(w, student);
  if (data.sections.includes("hafalan")) hafalanSection(w, student);
  if (data.sections.includes("catatan")) catatanSection(w, student);

  const now = new Date();
  pageFooter(doc, font, `Dicetak ${formatDate(now)} ${formatTime(now)} WIB. Rekap indikatif, bukan nilai rapor resmi.`);
  return doc.save();
}

// Nama berkas aman: "ringkasan-viii-a-rizki-maulana.pdf"
export function reportFileName(...parts: string[]) {
  return parts
    .join("-")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
