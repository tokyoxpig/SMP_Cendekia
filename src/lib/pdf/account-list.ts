import "server-only";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { Writer, letterhead, loadSchoolLogo, pageFooter } from "@/lib/pdf/writer";
import { SCHOOL_NAME } from "@/lib/report/data";
import { formatDate, formatTime } from "@/lib/format";
import type { NewAccount } from "@/lib/account-list";

// PDF daftar akun baru (R-03): satu-satunya tempat kata sandi awal tercetak.
// Dibuat di server lalu langsung dikirim ke Admin, tidak disimpan.
export async function renderAccountListPdf(accounts: NewAccount[], judul: string) {
  const doc = await PDFDocument.create();
  doc.setTitle("Daftar akun baru");
  doc.setAuthor(SCHOOL_NAME);
  doc.setCreator("LMS Cendekia");
  const [font, bold, logoPng] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold), loadSchoolLogo()]);
  const logo = logoPng ? await doc.embedPng(logoPng) : null;
  const now = new Date();

  const w = new Writer(doc, font, bold);
  letterhead(w, { school: SCHOOL_NAME, title: "Daftar Akun LMS", subtitle: judul, logo });
  w.paragraph(
    "Kata sandi awal hanya tercetak di dokumen ini dan tidak disimpan di sistem. Bagikan kepada pemilik akun, " +
      "sarankan mereka menggantinya lewat menu Akun setelah masuk, lalu musnahkan dokumen ini. " +
      "Bila kata sandi hilang, Admin dapat membuat kata sandi baru.",
    9,
  );
  w.y -= 8;
  w.table(
    [
      { header: "No", width: 0.7, align: "right" },
      { header: "Nama", width: 4 },
      { header: "Username", width: 3 },
      { header: "Kata sandi", width: 2.2 },
      { header: "Kelas/peran", width: 2 },
    ],
    accounts.map((a, i) => [String(i + 1), a.nama, a.username, a.kataSandi, a.keterangan]),
  );

  pageFooter(doc, font, `Dokumen rahasia. Dibuat ${formatDate(now)} ${formatTime(now)} WIB.`);
  return doc.save();
}
